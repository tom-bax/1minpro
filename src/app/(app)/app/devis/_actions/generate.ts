"use server";

import Anthropic from "@anthropic-ai/sdk";
import { createAnthropicClient, isTimeoutError, AI_TIMEOUT_MESSAGE } from "@/lib/ai/client";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/ratelimit";
import { ANTHROPIC_TOOL_INPUT_SCHEMA, DevisContenu, DevisToolOutputSchema } from "@/types/devis";
import { computeTotals } from "@/lib/devis/totals";
import { AI_MODEL, AI_MAX_TOKENS, AI_TIMEOUT_MS, MAX_DEVIS_IMAGES, type DevisImage } from "@/lib/ai/config";
import {
  buildSystemPromptPlaquiste,
  buildUserPromptDevis,
  type ArtisanContext,
  type CatalogueContext,
} from "@/lib/ai/prompts";
import { determineTvaRate, type TypeBatiment, type TypeTravaux } from "@/lib/tva/rules";
import {
  canCreateDevis,
  currentMonthStartIso,
  FREE_DEVIS_PER_MONTH,
} from "@/lib/billing/subscription";
import type { PrestationCatalogue } from "@/types/catalogue";
import { filterPrestationsByContext } from "@/lib/ai/catalogue-filter";
import { decideCatalogue } from "@/lib/ai/catalogue-readiness";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { reportLoadError } from "@/lib/list-state";
import { SESSION_EXPIREE } from "@/lib/messages-artisan";
import { decideProfil, PROFIL_INDISPONIBLE } from "@/lib/profil/lecture";

export type GenerateInput = {
  description: string;
  surface?: number;
  adresseClient?: string;
  typeBatiment?: TypeBatiment;
  typeTravaux?: TypeTravaux;
  /** Photos du chantier — analysées par la vision de Claude (photo → devis). */
  images?: DevisImage[];
};

type GenerateResult =
  | { success: true; devis: DevisContenu; inputTokens: number; outputTokens: number }
  | {
      success: false;
      error: string;
      code?:
        | "rate_limit"
        | "auth"
        | "ai"
        | "validation"
        | "trial_limit"
        | "catalogue_indisponible"
        | "profil_indisponible"
        | "quota_indisponible";
    };

export async function generateDevis(input: GenerateInput | string): Promise<GenerateResult> {
  // Compatibilité ascendante : accepte une string simple ou l'objet complet
  const ctx: GenerateInput =
    typeof input === "string" ? { description: input } : input;

  // Photo → devis : on peut générer à partir des seules photos (description facultative).
  if (!ctx.description?.trim() && ctx.images?.length) {
    ctx.description = "Génère le devis à partir des photos du chantier jointes.";
  }

  // ── Auth ──────────────────────────────────────────────────────────────────
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { success: false, error: SESSION_EXPIREE, code: "auth" };
  }

  // ── Rate limit ────────────────────────────────────────────────────────────
  const { allowed, remaining } = await checkRateLimit(user.id);
  if (!allowed) {
    return { success: false, error: "Limite atteinte — 20 générations par 24h. Réessaie demain.", code: "rate_limit" };
  }

  // Freemium : le quota de devis est MENSUEL (remis à zéro chaque mois calendaire).
  const now = new Date();
  const monthStartIso = currentMonthStartIso(now);

  // ── Chargement parallèle : profil + compteur de devis du mois + catalogue ──
  // Ces trois requêtes sont indépendantes → une seule latence au lieu de trois.
  const [profilRead, { count: devisCount, error: devisCountError }, catalogueRead] = await Promise.all([
    supabase
      .from("profiles")
      .select("metier, raison_sociale, tva_default, marge_default, taux_horaire, marge_materiaux_pct, abonnement_status")
      .eq("id", user.id)
      // `maybeSingle()` : `single()` rend une ERREUR quand il n'y a aucune ligne,
      // ce qui rend « compte neuf sans profil » et « base injoignable »
      // indiscernables — et jusqu'ici cette erreur n'était même pas lue.
      .maybeSingle(),
    supabase
      .from("devis")
      .select("*", { count: "exact", head: true })
      .eq("artisan_id", user.id)
      .gte("created_at", monthStartIso),
    // Catalogue PAGINÉ : l'API Supabase plafonne à 1000 lignes sans le signaler.
    // Au-delà, les prestations de fin d'alphabet n'atteindraient jamais le modèle,
    // qui chiffrerait ces postes hors du catalogue de l'artisan. `order("id")`
    // donne l'ordre total sans lequel deux tranches peuvent se recouvrir.
    fetchAllRows<PrestationCatalogue>((from, to) =>
      supabase
        .from("prestations_catalogue")
        .select("*")
        .eq("artisan_id", user.id)
        .eq("actif", true)
        .order("categorie")
        .order("id")
        .range(from, to)
    ),
  ]);

  // Le profil porte des valeurs qui changent les CHIFFRES du devis : marge
  // matériaux, taux horaire, métier, raison sociale — et le statut d'abonnement.
  // Illisible, il donnait silencieusement une marge générique, un devis signé
  // « L'artisan », et un abonné Pro rétrogradé à l'offre gratuite. Le catalogue
  // avait ce garde-fou depuis #81 ; le profil, lu dans la même requête groupée,
  // n'en avait aucun.
  if (decideProfil(profilRead) === "refus") {
    reportLoadError("profil_generation", profilRead.error);
    return { success: false, error: PROFIL_INDISPONIBLE, code: "profil_indisponible" };
  }
  const profile = profilRead.data;

  // ── Gating abonnement (offre gratuite : 3 devis / mois) ────────────────────
  // Un compteur illisible n'est pas un compteur à zéro : `?? 0` ROUVRAIT le
  // quota à chaque panne de lecture. On refuse plutôt que d'offrir.
  if (devisCountError || devisCount === null) {
    reportLoadError("quota_devis", devisCountError ?? new Error("compteur indisponible"));
    return {
      success: false,
      error: "Impossible de vérifier ton quota de devis pour l'instant. Réessaie dans un moment.",
      code: "quota_indisponible",
    };
  }
  const gate = canCreateDevis(profile?.abonnement_status, devisCount);
  if (!gate.allowed) {
    return {
      success: false,
      error: `Offre gratuite : ${FREE_DEVIS_PER_MONTH} devis par mois atteints. Passe au plan Pro pour des devis illimités.`,
      code: "trial_limit",
    };
  }

  // Un catalogue VIDE est légitime (compte neuf) : on bascule alors volontairement
  // sur des prix de marché. Un catalogue ILLISIBLE ne l'est pas — sans ce garde-fou,
  // une lecture en échec produit exactement le même résultat qu'un catalogue vide :
  // le prompt générique, donc un devis chiffré sur des tarifs qui ne sont PAS ceux
  // de l'artisan, présenté sans le moindre signe distinctif. Il pourrait l'envoyer
  // tel quel. On préfère ne pas générer.
  const decision = decideCatalogue(catalogueRead);
  if (decision === "refus") {
    reportLoadError("catalogue_generation", catalogueRead.error ?? new Error("lecture partielle"));
    return {
      success: false,
      error:
        "Tes prix n'ont pas pu être chargés. On ne te propose pas un devis chiffré sur des tarifs génériques sans te le dire — réessaie dans un moment.",
      code: "catalogue_indisponible",
    };
  }

  const catalogue: CatalogueContext = { prestations: catalogueRead.rows };

  // ── Sélection du system prompt ────────────────────────────────────────────
  const tvaSuggestion = determineTvaRate({
    typeBatiment: ctx.typeBatiment ?? "logement_existant",
    typeTravaux: ctx.typeTravaux ?? "renovation_standard",
  });

  let systemPrompt: string;
  // Nombre de prestations réellement injectées au prompt (pour le log de coût).
  let prestationsInjectees = 0;

  if (decision === "calibre") {
    // Prompt plaquiste calibré sur le catalogue réel.
    // Le catalogue non vide SUFFIT à activer le calibrage : les prestations importées
    // portent déjà leur prix (`prix_mo_unitaire_ht`). Le taux horaire n'est qu'un
    // fallback pour CALCULER le prix MO des prestations qui n'ont qu'un temps.
    const artisanCtx: ArtisanContext = {
      raisonSociale: profile?.raison_sociale ?? "L'artisan",
      metier: profile?.metier ?? "plaquiste",
      tauxHoraire: profile?.taux_horaire ?? 0,
      margeMateriauxPct: profile?.marge_materiaux_pct ?? profile?.marge_default ?? 20,
      tvaSuggestion,
    };
    // Filtre contextuel : n'injecter que les prestations pertinentes au chantier
    // (réduit fortement les tokens système). Fallback = tout le catalogue si le
    // filtre serait trop agressif — la règle « ne jamais inventer de prix » borne le risque.
    const catalogueContextuel: CatalogueContext = {
      prestations: filterPrestationsByContext(catalogue.prestations, ctx.description),
    };
    prestationsInjectees = catalogueContextuel.prestations.length;
    systemPrompt = buildSystemPromptPlaquiste(artisanCtx, catalogueContextuel);
  } else {
    // Fallback générique : catalogue vide → prix de marché (pas encore « TES prix »)
    const metierCtx = profile?.metier ? `L'artisan est ${profile.metier}.` : "";
    const tvaSuggestionStr = `TVA par défaut : ${tvaSuggestion.taux}% (${tvaSuggestion.baseJuridique}).`;
    systemPrompt = `Tu es un assistant expert en devis pour artisans du bâtiment français.
${metierCtx}
${tvaSuggestionStr}

Règles :
- Prix unitaires réalistes pour la France métropolitaine (tarifs 2025)
- Sépare main d'œuvre et fournitures quand c'est pertinent
- TVA 10% pour travaux de rénovation, 20% pour neuf, 5.5% pour économies d'énergie
- Intitulés de lignes clairs et professionnels
- Quantités et unités précises
- Ne fournis PAS les totaux : ils seront calculés côté serveur`;
  }

  // ── Anthropic ─────────────────────────────────────────────────────────────
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    // Message destiné à l'artisan : pas de nom de variable ni de fichier de conf.
    // Le détail technique part dans les logs serveur, pas à l'écran.
    console.error("[generateDevis] ANTHROPIC_API_KEY absente — génération IA indisponible");
    return {
      success: false,
      error:
        "La génération de devis est momentanément indisponible. Réessaie dans quelques minutes — si ça persiste, contacte le support.",
      code: "ai",
    };
  }

  const client = createAnthropicClient(apiKey, AI_TIMEOUT_MS.generateDevis);
  const startedAt = Date.now();
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    const userMessage = buildUserPromptDevis({
      description: ctx.description,
      surface: ctx.surface,
      adresseClient: ctx.adresseClient,
    });

    // Photo → devis : si des photos sont jointes, on les passe en blocs image à la
    // vision de Claude, avec une consigne d'analyse (surfaces, quantités, travaux visibles).
    const images = (ctx.images ?? []).slice(0, MAX_DEVIS_IMAGES);
    const userContent: Anthropic.ContentBlockParam[] = [
      ...images.map((img) => ({
        type: "image" as const,
        source: { type: "base64" as const, media_type: img.mediaType, data: img.data },
      })),
      {
        type: "text" as const,
        text: images.length
          ? `${userMessage}\n\nAnalyse les photos du chantier ci-jointes : identifie les travaux visibles, estime les surfaces et quantités à partir des repères visuels, et intègre-les au devis. Si une mesure est incertaine, choisis une estimation raisonnable et reste cohérent.`
          : userMessage,
      },
    ];

    const response = await client.messages.create({
      model: AI_MODEL,
      max_tokens: AI_MAX_TOKENS.generateDevis,
      // Prompt caching : le system prompt (calibré sur le catalogue de l'artisan)
      // est stable entre générations → mis en cache pour réduire les tokens facturés.
      system: [{ type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } }],
      tools: [{ name: "create_devis", description: "Génère un devis structuré à partir de la description des travaux", input_schema: ANTHROPIC_TOOL_INPUT_SCHEMA }],
      tool_choice: { type: "tool", name: "create_devis" },
      messages: [{ role: "user", content: images.length ? userContent : userMessage }],
    });

    inputTokens = response.usage.input_tokens;
    outputTokens = response.usage.output_tokens;

    const toolBlock = response.content.find((b) => b.type === "tool_use");
    if (!toolBlock || toolBlock.type !== "tool_use") {
      throw new Error("L'IA n'a pas retourné de devis structuré");
    }

    // Validation runtime de la sortie du modèle AVANT tout chiffrage : on refuse
    // les valeurs aberrantes (prix négatif, TVA hors barème, quantité nulle, > MAX lignes)
    // plutôt que de produire un devis faux. Les totaux restent calculés serveur.
    const parsed = DevisToolOutputSchema.safeParse(toolBlock.input);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((i) => `${i.path.join(".") || "(racine)"}: ${i.message}`)
        .join(" · ");
      throw Object.assign(new Error(`Sortie IA invalide — ${detail}`), { _validation: true });
    }
    const raw = parsed.data;

    const { lignesWithTotals, total_ht, total_tva, total_ttc } = computeTotals(raw.lignes);

    const devis: DevisContenu = {
      titre: raw.titre,
      description_travaux: raw.description_travaux,
      lignes: lignesWithTotals,
      total_ht,
      total_tva,
      total_ttc,
      conditions: raw.conditions,
      delai_realisation: raw.delai_realisation,
      validite_jours: raw.validite_jours ?? 30,
    };

    await supabase.from("agent_runs").insert({
      artisan_id: user.id,
      mode: "generate_devis",
      model: AI_MODEL,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      duration_ms: Date.now() - startedAt,
      status: "success",
    });

    console.log(`[generateDevis] user=${user.id.slice(0, 8)} tokens=${inputTokens}+${outputTokens} remaining=${remaining} catalogue=${catalogue.prestations.length} injectées=${prestationsInjectees}`);

    return { success: true, devis, inputTokens, outputTokens };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await supabase.from("agent_runs").insert({
      artisan_id: user.id,
      mode: "generate_devis",
      model: AI_MODEL,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      duration_ms: Date.now() - startedAt,
      status: "error",
      error_message: msg,
    });
    console.error("[generateDevis] error:", msg);
    const isValidation = err instanceof Error && (err as { _validation?: boolean })._validation === true;
    const timedOut = isTimeoutError(err);
    // Observabilité : capture dans Sentry (no-op sans DSN). Une validation (sortie modèle
    // mal formée) et un dépassement de délai sont attendus → tags distincts pour ne pas
    // les traiter comme des incidents.
    Sentry.captureException(err, {
      tags: {
        feature: "generate_devis",
        kind: isValidation ? "validation" : timedOut ? "timeout" : "ai",
      },
      user: { id: user.id },
      extra: { inputTokens, outputTokens, catalogue: catalogue.prestations.length },
    });
    if (isValidation) {
      return {
        success: false,
        error: "L'IA a renvoyé un devis mal formé. Reformule ta demande et réessaie.",
        code: "validation",
      };
    }
    // Un dépassement de délai se corrige (réessayer, alléger les photos) : on le
    // dit, au lieu d'un « erreur » générique qui laisse l'artisan sans recours.
    return {
      success: false,
      error: timedOut ? AI_TIMEOUT_MESSAGE : "Erreur lors de la génération. Réessaie dans un instant.",
      code: "ai",
    };
  }
}
