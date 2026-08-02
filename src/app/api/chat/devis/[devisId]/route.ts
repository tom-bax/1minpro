import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import * as Sentry from "@sentry/nextjs";
import { createAnthropicClient, isTimeoutError, AI_TIMEOUT_MESSAGE } from "@/lib/ai/client";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { reportLoadError } from "@/lib/list-state";
import { decideCatalogue } from "@/lib/ai/catalogue-readiness";
import { nextVersionNumber, doitPoursuivreRecherche, replyChat } from "@/lib/ai/chat/guards";
import { checkRateLimit } from "@/lib/ratelimit";
import { CHAT_TOOLS } from "@/lib/ai/chat/tools";
import { rechercherPrestations, formatterResultatRecherche } from "@/lib/ai/chat/recherche-catalogue";
import { limiterHistorique, mentionHistoriqueTronque } from "@/lib/ai/chat/historique";
import { peutContinuer } from "@/lib/budget-temps";
import { SESSION_EXPIREE } from "@/lib/messages-artisan";
import { decideProfil, PROFIL_INDISPONIBLE } from "@/lib/profil/lecture";
import { computeDiff, applyToolOps } from "@/lib/ai/chat/diff-engine";
import { buildSystemPromptChatbot } from "@/lib/ai/prompts";
import { determineTvaRate } from "@/lib/tva/rules";
import type { DevisContenu } from "@/types/devis";
import type { PrestationCatalogue } from "@/types/catalogue";
import type { ArtisanContext, CatalogueContext } from "@/lib/ai/prompts";
import { AI_MODEL, AI_MAX_TOKENS, AI_CHAT_MAX_HISTORY, AI_TIMEOUT_MS } from "@/lib/ai/config";
import { canModifyDevis, FREE_MODIFS_PER_DEVIS } from "@/lib/billing/subscription";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  message: string;
  history: ChatMessage[];
  apply?: boolean; // true = applique les ops en base
}

export interface ChatResponse {
  reply: string;
  toolOps?: Array<{ tool: string; input: Record<string, unknown>; result?: string }>;
  candidateDevis?: DevisContenu;
  diff?: ReturnType<typeof computeDiff>;
  applied?: boolean;
  versionNum?: number;
  catalogResults?: Array<{ nom: string; prix: string; unite: string }>;
}

// L'appel modèle peut durer jusqu'à `AI_TIMEOUT_MS.chatDevis` (45 s), et une
// recherche au catalogue en ajoute un second. Sans déclaration explicite, la
// plateforme coupe bien avant et l'artisan reçoit une erreur brute au lieu du
// message prévu. La valeur borne aussi le nombre de tours (cf. `peutContinuer`).
export const maxDuration = 60;

/**
 * Tours de recherche au catalogue autorisés avant la réponse finale.
 *
 * Deux suffisent : chercher, puis affiner une fois si la première requête était
 * trop large. Au-delà, le modèle tourne en rond aux frais de l'artisan.
 */
const MAX_TOURS_RECHERCHE = 2;

/** Marge de sécurité au-delà du délai modèle, pour rendre la réponse. */
const MARGE_REPONSE_MS = 3_000;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ devisId: string }> }
) {
  const debutMs = Date.now();
  const { devisId } = await params;
  const body = (await req.json()) as ChatRequest;

  // Validation d'entrée : message obligatoire, historique borné et bien formé.
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) {
    return NextResponse.json({ error: "Message vide" }, { status: 400 });
  }
  const historiqueRecu: ChatMessage[] = (Array.isArray(body?.history) ? body.history : []).filter(
    (m): m is ChatMessage =>
      !!m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
  );
  // La coupe reste nécessaire (coût, fenêtre de contexte) — mais elle était
  // faite EN SILENCE : le modèle recevait une conversation qui semblait
  // complète et commençait au milieu.
  const { messages: history, tronques } = limiterHistorique(historiqueRecu, AI_CHAT_MAX_HISTORY);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: SESSION_EXPIREE }, { status: 401 });

  // Rate limit : le chat consomme des appels Anthropic → même budget IA que la
  // génération (20 / 24h glissantes par artisan). Protège contre l'abus/coût.
  const { allowed } = await checkRateLimit(user.id);
  if (!allowed) {
    return NextResponse.json(
      { error: "Limite d'utilisation IA atteinte (20 / 24h). Réessaie demain." },
      { status: 429 }
    );
  }

  // `maybeSingle()` : `single()` renvoie une erreur quand il n'y a aucune ligne,
  // ce qui rendait « devis supprimé » et « base injoignable » indiscernables.
  const { data: devisRow, error: devisError } = await supabase
    .from("devis")
    .select("id, numero, contenu, artisan_id")
    .eq("id", devisId)
    .maybeSingle();

  if (devisError) {
    reportLoadError("chat_devis", devisError);
    return NextResponse.json(
      { error: "Impossible de lire ce devis pour l'instant. Réessaie dans un moment." },
      { status: 503 }
    );
  }
  if (!devisRow) return NextResponse.json({ error: "Devis introuvable" }, { status: 404 });

  // Défense en profondeur : ne pas dépendre uniquement de la RLS pour l'ownership.
  if (devisRow.artisan_id !== user.id) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 404 });
  }

  const devisActuel = devisRow.contenu as DevisContenu;

  // Charger profil + catalogue + nombre de modifications IA déjà appliquées à ce devis
  const [profilRead, catalogueRead, { count: aiModifCount, error: modifCountError }] =
    await Promise.all([
      // `maybeSingle()` : `single()` rend une erreur quand il n'y a aucune ligne,
      // ce qui confondait « compte neuf » et « base injoignable ».
      supabase.from("profiles").select("raison_sociale, taux_horaire, marge_materiaux_pct, tva_default, marge_default, abonnement_status").eq("id", user.id).maybeSingle(),
      // Paginé ET vérifié, comme la génération (#81) : un catalogue illisible
      // devenait un catalogue VIDE, et le chatbot proposait alors des prix qui ne
      // sont pas ceux de l'artisan — sur un devis déjà chiffré sur les siens.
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
      supabase.from("devis_versions").select("*", { count: "exact", head: true }).eq("devis_id", devisId).eq("modified_by", "ai"),
    ]);

  // Le profil porte le taux horaire qui sert à chiffrer les prestations n'ayant
  // qu'un temps, la marge matériaux, et le statut d'abonnement. Illisible, il
  // retombait sur 45 €/h et 20 % de marge — des valeurs génériques appliquées à
  // un devis DÉJÀ chiffré sur celles de l'artisan, donc un document incohérent
  // avec lui-même. Et l'abonné Pro se voyait rétrograder à l'offre gratuite.
  if (decideProfil(profilRead) === "refus") {
    reportLoadError("profil_chat", profilRead.error);
    return NextResponse.json({ error: PROFIL_INDISPONIBLE }, { status: 503 });
  }
  const profile = profilRead.data;

  if (decideCatalogue(catalogueRead) === "refus") {
    reportLoadError("chat_catalogue", catalogueRead.error ?? new Error("lecture partielle"));
    return NextResponse.json(
      {
        error:
          "Tes prix n'ont pas pu être chargés. Réessaie dans un moment — on ne va pas te proposer des tarifs qui ne sont pas les tiens.",
      },
      { status: 503 }
    );
  }

  // Freemium : sur l'offre gratuite, 2 modifications IA appliquées par devis.
  // On bloque AVANT l'appel Anthropic quand l'artisan tente d'APPLIQUER au-delà
  // du quota — les questions et aperçus (apply=false) restent libres.
  if (body.apply) {
    // Un compteur illisible n'est pas un compteur à zéro : avec `?? 0`, une
    // lecture en échec ROUVRAIT le quota. On refuse plutôt que d'offrir.
    if (modifCountError || aiModifCount === null) {
      reportLoadError("chat_quota", modifCountError ?? new Error("compteur indisponible"));
      return NextResponse.json(
        { error: "Impossible de vérifier ton quota de modifications pour l'instant. Réessaie dans un moment." },
        { status: 503 }
      );
    }
    const modifGate = canModifyDevis(profile?.abonnement_status, aiModifCount);
    if (!modifGate.allowed) {
      return NextResponse.json(
        {
          error: `Offre gratuite : ${FREE_MODIFS_PER_DEVIS} modifications par devis. Passe au plan Pro pour modifier sans limite.`,
          code: "modif_limit",
        },
        { status: 402 }
      );
    }
  }

  const catalogue: CatalogueContext = { prestations: catalogueRead.rows };
  const tvaSuggestion = determineTvaRate({ typeBatiment: "logement_existant", typeTravaux: "renovation_standard" });

  const artisanCtx: ArtisanContext = {
    raisonSociale: profile?.raison_sociale ?? "L'artisan",
    metier: "plaquiste",
    tauxHoraire: profile?.taux_horaire ?? 45,
    margeMateriauxPct: profile?.marge_materiaux_pct ?? profile?.marge_default ?? 20,
    tvaSuggestion,
  };

  const systemPrompt = buildSystemPromptChatbot(artisanCtx, catalogue);

  // Construire le contexte du devis pour le message système
  const devisContext =
    `\n\n## DEVIS ACTUEL (N°${devisRow.numero})\n\n${JSON.stringify(devisActuel, null, 2)}` +
    // Bloc NON caché : il varie d'un tour à l'autre, contrairement au prompt
    // système. L'y mettre invaliderait le cache à chaque message.
    (mentionHistoriqueTronque(tronques) ?? "");

  const client = createAnthropicClient(process.env.ANTHROPIC_API_KEY!, AI_TIMEOUT_MS.chatDevis);

  // Appel Claude avec tool_use
  const messages: Anthropic.MessageParam[] = [
    ...history.map((m) => ({ role: m.role, content: m.content } as Anthropic.MessageParam)),
    { role: "user", content: message },
  ];

  /** Prix affiché pour une prestation : prix direct, sinon dérivé du taux horaire. */
  const prixAffiche = (p: PrestationCatalogue): string =>
    p.prix_mo_unitaire_ht
      ? `${p.prix_mo_unitaire_ht}€HT`
      : p.temps_minutes_par_unite
      ? `≈${((artisanCtx.tauxHoraire * p.temps_minutes_par_unite) / 60).toFixed(2)}€HT`
      : "prix non défini";

  /** Exécute une recherche catalogue et rend ce qui sera lu par le modèle ET par l'app. */
  const executerRecherche = (query: string) => {
    const { resultats, total } = rechercherPrestations(catalogue.prestations, query);
    const lignes = resultats.map((p) => ({
      nom: p.nom,
      prix: prixAffiche(p),
      unite: p.unite as string,
    }));
    return { lignes, texte: formatterResultatRecherche(query, lignes, total) };
  };

  // L'appel modèle est le seul point qui peut échouer pour une raison externe
  // (délai dépassé, panne du fournisseur). Sans capture, la route jetait et Next
  // renvoyait un 500 nu : le chat restait muet, sans un mot d'explication.
  let response: Anthropic.Message;
  let inputTokens = 0;
  let outputTokens = 0;
  const toolOps: Array<{ tool: string; input: Record<string, unknown>; result?: string }> = [];
  const catalogResults: NonNullable<ChatResponse["catalogResults"]> = [];

  /**
   * Boucle de recherche au catalogue.
   *
   * LE DÉFAUT CORRIGÉ ICI. `search_catalog` était un cul-de-sac : le modèle
   * l'appelait — la description de l'outil lui dit « chercher AVANT d'inventer
   * un prix » — et sa réponse ne lui revenait JAMAIS. Le tour se terminait sur
   * un tool_use sans résultat, `modifyingOps` était vide, et l'artisan qui
   * venait de demander « ajoute une cloison BA13 » ne voyait aucune
   * modification, ni la moindre erreur. La demande partait dans le vide.
   *
   * On ne poursuit que si le tour ne contient QUE des recherches : dès que le
   * modèle propose une modification, il a tranché, et c'est elle qui compte.
   */
  let tour = 0;
  try {
    for (;;) {
      response = await client.messages.create({
        model: AI_MODEL,
        max_tokens: AI_MAX_TOKENS.chatDevis,
        // Prompt caching : le system prompt (catalogue) est stable sur une session de
        // chat → mis en cache. Le contexte du devis, volatile, reste un bloc non caché.
        system: [
          { type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } },
          { type: "text", text: devisContext },
        ],
        tools: CHAT_TOOLS,
        messages,
      });
      inputTokens += response.usage.input_tokens;
      outputTokens += response.usage.output_tokens;

      const outils = response.content.filter((b) => b.type === "tool_use");

      // Ne jamais entamer un tour qu'on n'a pas le temps de finir : coupé par la
      // plateforme, le chat rendrait une erreur brute au lieu du message prévu.
      const tempsDisponible = peutContinuer(
        debutMs,
        Date.now(),
        maxDuration,
        AI_TIMEOUT_MS.chatDevis + MARGE_REPONSE_MS
      );
      if (!doitPoursuivreRecherche(outils, tour, MAX_TOURS_RECHERCHE, tempsDisponible)) break;

      const resultatsOutils: Anthropic.ToolResultBlockParam[] = [];
      for (const bloc of outils) {
        const input = bloc.input as Record<string, unknown>;
        const { lignes, texte } = executerRecherche(String(input.query ?? ""));
        catalogResults.push(...lignes);
        toolOps.push({ tool: bloc.name, input, result: texte });
        resultatsOutils.push({ type: "tool_result", tool_use_id: bloc.id, content: texte });
      }

      messages.push({ role: "assistant", content: response.content });
      messages.push({ role: "user", content: resultatsOutils });
      tour++;
    }
  } catch (err) {
    const timedOut = isTimeoutError(err);
    Sentry.captureException(err, {
      tags: { feature: "chat_devis", kind: timedOut ? "timeout" : "ai" },
      user: { id: user.id },
      extra: { devisId, apply: Boolean(body.apply) },
    });
    return NextResponse.json(
      {
        error: timedOut
          ? AI_TIMEOUT_MESSAGE
          : "L'assistant n'a pas pu répondre. Réessaie dans un moment — ton devis est inchangé.",
      },
      { status: 503 }
    );
  }

  // Extraire le texte et les tool_use du DERNIER tour (ceux des tours
  // précédents ont déjà été consignés par la boucle de recherche).
  let replyText = "";

  for (const block of response.content) {
    if (block.type === "text") {
      replyText += block.text;
    } else if (block.type === "tool_use") {
      const input = block.input as Record<string, unknown>;

      if (block.name === "search_catalog") {
        const { lignes, texte } = executerRecherche(String(input.query ?? ""));
        catalogResults.push(...lignes);
        toolOps.push({ tool: block.name, input, result: texte });
      } else {
        toolOps.push({ tool: block.name, input });
      }
    }
  }

  // Calculer le devis candidat (dry-run)
  let candidateDevis: DevisContenu | undefined;
  let diff: ReturnType<typeof computeDiff> | undefined;

  const modifyingOps = toolOps.filter((op) => op.tool !== "search_catalog");

  if (modifyingOps.length > 0) {
    candidateDevis = applyToolOps(devisActuel, modifyingOps, catalogue.prestations);
    diff = computeDiff(devisActuel, candidateDevis);
  }

  // Si apply=true, persiste en base + crée une version
  let applied = false;
  let versionNum: number | undefined;

  if (body.apply && candidateDevis) {
    // `maybeSingle()` : sans version existante, `single()` renvoie une erreur —
    // indiscernable d'une base injoignable.
    const { data: lastVersion, error: lastVersionError } = await supabase
      .from("devis_versions")
      .select("version_num")
      .eq("devis_id", devisId)
      .order("version_num", { ascending: false })
      .limit(1)
      .maybeSingle();

    const prochaineVersion = nextVersionNumber(lastVersion?.version_num ?? null, lastVersionError);
    if (prochaineVersion === null) {
      reportLoadError("chat_version", lastVersionError ?? new Error("version illisible"));
      return NextResponse.json(
        { error: "Impossible d'enregistrer la modification pour l'instant. Ton devis n'a pas été touché." },
        { status: 503 }
      );
    }
    versionNum = prochaineVersion;

    // Snapshot de l'ancienne version AVANT de toucher au devis : sans lui, une
    // modification appliquée ne serait plus traçable ni réversible.
    const { error: snapshotError } = await supabase.from("devis_versions").insert({
      devis_id: devisId,
      version_num: versionNum,
      snapshot: devisActuel,
      modified_by: "ai",
      modification_summary: message.slice(0, 200),
    });
    if (snapshotError) {
      reportLoadError("chat_snapshot", snapshotError);
      return NextResponse.json(
        { error: "Impossible d'enregistrer la modification pour l'instant. Ton devis n'a pas été touché." },
        { status: 503 }
      );
    }

    const { error: updateError } = await supabase
      .from("devis")
      .update({
        contenu: candidateDevis,
        total_ht: candidateDevis.total_ht,
        total_ttc: candidateDevis.total_ttc,
        updated_at: new Date().toISOString(),
      })
      .eq("id", devisId)
      // Défense en profondeur : l'appartenance est déjà vérifiée plus haut, mais
      // une écriture ne doit jamais dépendre d'un seul contrôle.
      .eq("artisan_id", user.id);

    // LE défaut : `applied = true` était affirmé sans regarder l'écriture. Sur un
    // échec, l'artisan lisait « modification appliquée » alors que son devis
    // n'avait pas bougé — et pouvait l'envoyer en croyant la correction faite.
    if (updateError) {
      reportLoadError("chat_update", updateError);
      return NextResponse.json(
        { error: "La modification n'a pas pu être enregistrée. Ton devis est inchangé — réessaie dans un moment." },
        { status: 503 }
      );
    }

    applied = true;
  }

  // Log agent_run
  await supabase.from("agent_runs").insert({
    artisan_id: user.id,
    devis_id: devisId,
    mode: "chat_modify_quote",
    model: AI_MODEL,
    // Cumul de TOUS les tours : avec un seul tour comptabilisé, une recherche au
    // catalogue passait pour gratuite et le coût réel du chat restait invisible.
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    status: "success",
    duration_ms: Date.now() - debutMs,
  });

  const result: ChatResponse = {
    reply: replyChat(replyText, modifyingOps.length > 0, catalogResults.length > 0 || toolOps.length > 0),
    toolOps: toolOps.length > 0 ? toolOps : undefined,
    candidateDevis,
    diff,
    applied,
    versionNum,
    catalogResults: catalogResults.length > 0 ? catalogResults : undefined,
  };

  return NextResponse.json(result);
}
