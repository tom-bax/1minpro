"use server";

import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/ratelimit";
import { ANTHROPIC_TOOL_INPUT_SCHEMA, DevisContenu, computeTotals } from "@/types/devis";
import {
  buildSystemPromptPlaquiste,
  buildUserPromptDevis,
  type ArtisanContext,
  type CatalogueContext,
} from "@/lib/ai/prompts";
import { determineTvaRate, type TypeBatiment, type TypeTravaux } from "@/lib/tva/rules";
import { canCreateDevis, TRIAL_DEVIS_LIMIT } from "@/lib/subscription";
import type { PrestationCatalogue } from "@/types/catalogue";

const MODEL = "claude-sonnet-4-6";

export type GenerateInput = {
  description: string;
  surface?: number;
  adresseClient?: string;
  typeBatiment?: TypeBatiment;
  typeTravaux?: TypeTravaux;
};

type GenerateResult =
  | { success: true; devis: DevisContenu; inputTokens: number; outputTokens: number }
  | { success: false; error: string; code?: "rate_limit" | "auth" | "ai" | "validation" | "trial_limit" };

export async function generateDevis(input: GenerateInput | string): Promise<GenerateResult> {
  // Compatibilité ascendante : accepte une string simple ou l'objet complet
  const ctx: GenerateInput =
    typeof input === "string" ? { description: input } : input;

  // ── Auth ──────────────────────────────────────────────────────────────────
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { success: false, error: "Non authentifié", code: "auth" };
  }

  // ── Rate limit ────────────────────────────────────────────────────────────
  const { allowed, remaining } = await checkRateLimit(user.id);
  if (!allowed) {
    return { success: false, error: "Limite atteinte — 20 générations par 24h. Réessaie demain.", code: "rate_limit" };
  }

  // ── Profil artisan ────────────────────────────────────────────────────────
  const { data: profile } = await supabase
    .from("profiles")
    .select("metier, raison_sociale, tva_default, marge_default, taux_horaire, marge_materiaux_pct, abonnement_status")
    .eq("id", user.id)
    .single();

  // ── Gating abonnement (essai gratuit limité) ───────────────────────────────
  const { count: devisCount } = await supabase
    .from("devis")
    .select("*", { count: "exact", head: true })
    .eq("artisan_id", user.id);

  const gate = canCreateDevis(profile?.abonnement_status, devisCount ?? 0);
  if (!gate.allowed) {
    return {
      success: false,
      error: `Limite de l'essai gratuit atteinte (${TRIAL_DEVIS_LIMIT} devis). Passe au plan Pro pour générer des devis illimités.`,
      code: "trial_limit",
    };
  }

  // ── Catalogue plaquiste (si disponible) ───────────────────────────────────
  const { data: prestations } = await supabase
    .from("prestations_catalogue")
    .select("*")
    .eq("artisan_id", user.id)
    .eq("actif", true)
    .order("categorie");

  const catalogue: CatalogueContext = { prestations: (prestations as PrestationCatalogue[]) ?? [] };

  // ── Sélection du system prompt ────────────────────────────────────────────
  const tvaSuggestion = determineTvaRate({
    typeBatiment: ctx.typeBatiment ?? "logement_existant",
    typeTravaux: ctx.typeTravaux ?? "renovation_standard",
  });

  let systemPrompt: string;

  if (profile?.taux_horaire && catalogue.prestations.length > 0) {
    // Prompt plaquiste calibré avec catalogue réel
    const artisanCtx: ArtisanContext = {
      raisonSociale: profile.raison_sociale ?? "L'artisan",
      metier: profile.metier ?? "plaquiste",
      tauxHoraire: profile.taux_horaire,
      margeMateriauxPct: profile.marge_materiaux_pct ?? profile.marge_default ?? 20,
      tvaSuggestion,
    };
    systemPrompt = buildSystemPromptPlaquiste(artisanCtx, catalogue);
  } else {
    // Fallback générique (catalogue pas encore chargé)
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
    return { success: false, error: "Clé API Anthropic manquante — configure ANTHROPIC_API_KEY dans .env.local", code: "ai" };
  }

  const client = new Anthropic({ apiKey });
  const startedAt = Date.now();
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    const userMessage = buildUserPromptDevis({
      description: ctx.description,
      surface: ctx.surface,
      adresseClient: ctx.adresseClient,
    });

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 4096,
      system: systemPrompt,
      tools: [{ name: "create_devis", description: "Génère un devis structuré à partir de la description des travaux", input_schema: ANTHROPIC_TOOL_INPUT_SCHEMA }],
      tool_choice: { type: "tool", name: "create_devis" },
      messages: [{ role: "user", content: userMessage }],
    });

    inputTokens = response.usage.input_tokens;
    outputTokens = response.usage.output_tokens;

    const toolBlock = response.content.find((b) => b.type === "tool_use");
    if (!toolBlock || toolBlock.type !== "tool_use") {
      throw new Error("L'IA n'a pas retourné de devis structuré");
    }

    const raw = toolBlock.input as {
      titre: string;
      description_travaux: string;
      lignes: Array<{ description: string; quantite: number; unite: string; prix_unitaire_ht: number; tva: number }>;
      conditions?: string;
      delai_realisation?: string;
      validite_jours?: number;
    };

    const { lignesWithTotals, total_ht, total_tva, total_ttc } = computeTotals(
      raw.lignes.map((l) => ({
        description: l.description,
        quantite: l.quantite,
        unite: l.unite as DevisContenu["lignes"][number]["unite"],
        prix_unitaire_ht: l.prix_unitaire_ht,
        tva: l.tva as DevisContenu["lignes"][number]["tva"],
      }))
    );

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
      model: MODEL,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      duration_ms: Date.now() - startedAt,
      status: "success",
    });

    console.log(`[generateDevis] user=${user.id.slice(0, 8)} tokens=${inputTokens}+${outputTokens} remaining=${remaining} catalogue=${catalogue.prestations.length} prestations`);

    return { success: true, devis, inputTokens, outputTokens };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await supabase.from("agent_runs").insert({
      artisan_id: user.id,
      mode: "generate_devis",
      model: MODEL,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      duration_ms: Date.now() - startedAt,
      status: "error",
      error_message: msg,
    });
    console.error("[generateDevis] error:", msg);
    return { success: false, error: "Erreur lors de la génération. Réessaie dans un instant.", code: "ai" };
  }
}
