import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import * as Sentry from "@sentry/nextjs";
import { createAnthropicClient, isTimeoutError, AI_TIMEOUT_MESSAGE } from "@/lib/ai/client";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { reportLoadError } from "@/lib/list-state";
import { decideCatalogue } from "@/lib/ai/catalogue-readiness";
import { nextVersionNumber } from "@/lib/ai/chat/guards";
import { checkRateLimit } from "@/lib/ratelimit";
import { CHAT_TOOLS } from "@/lib/ai/chat/tools";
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

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ devisId: string }> }
) {
  const { devisId } = await params;
  const body = (await req.json()) as ChatRequest;

  // Validation d'entrée : message obligatoire, historique borné et bien formé.
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) {
    return NextResponse.json({ error: "Message vide" }, { status: 400 });
  }
  const history: ChatMessage[] = (Array.isArray(body?.history) ? body.history : [])
    .filter(
      (m): m is ChatMessage =>
        !!m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string"
    )
    .slice(-AI_CHAT_MAX_HISTORY);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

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
  const [{ data: profile }, catalogueRead, { count: aiModifCount, error: modifCountError }] =
    await Promise.all([
      supabase.from("profiles").select("raison_sociale, taux_horaire, marge_materiaux_pct, tva_default, marge_default, abonnement_status").eq("id", user.id).single(),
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
  const devisContext = `\n\n## DEVIS ACTUEL (N°${devisRow.numero})\n\n${JSON.stringify(devisActuel, null, 2)}`;

  const client = createAnthropicClient(process.env.ANTHROPIC_API_KEY!, AI_TIMEOUT_MS.chatDevis);

  // Appel Claude avec tool_use
  const messages: Anthropic.MessageParam[] = [
    ...history.map((m) => ({ role: m.role, content: m.content } as Anthropic.MessageParam)),
    { role: "user", content: message },
  ];

  // L'appel modèle est le seul point qui peut échouer pour une raison externe
  // (délai dépassé, panne du fournisseur). Sans capture, la route jetait et Next
  // renvoyait un 500 nu : le chat restait muet, sans un mot d'explication.
  let response: Anthropic.Message;
  try {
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

  // Extraire le texte et les tool_use
  let replyText = "";
  const toolOps: Array<{ tool: string; input: Record<string, unknown>; result?: string }> = [];
  const catalogResults: ChatResponse["catalogResults"] = [];

  for (const block of response.content) {
    if (block.type === "text") {
      replyText += block.text;
    } else if (block.type === "tool_use") {
      const input = block.input as Record<string, unknown>;

      // Gestion search_catalog en temps réel
      if (block.name === "search_catalog") {
        const query = (input.query as string).toLowerCase();
        const results = catalogue.prestations
          .filter((p) => p.nom.toLowerCase().includes(query) || p.description?.toLowerCase().includes(query))
          .slice(0, 5)
          .map((p) => ({
            nom: p.nom,
            prix: p.prix_mo_unitaire_ht
              ? `${p.prix_mo_unitaire_ht}€HT`
              : p.temps_minutes_par_unite
              ? `≈${((artisanCtx.tauxHoraire * p.temps_minutes_par_unite) / 60).toFixed(2)}€HT`
              : "prix non défini",
            unite: p.unite,
          }));
        catalogResults.push(...results);
        toolOps.push({ tool: block.name, input, result: JSON.stringify(results) });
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
    input_tokens: response.usage.input_tokens,
    output_tokens: response.usage.output_tokens,
    status: "success",
    duration_ms: 0,
  });

  const result: ChatResponse = {
    reply: replyText || (toolOps.length > 0 ? "J'ai analysé ta demande. Voici ce que je propose :" : ""),
    toolOps: toolOps.length > 0 ? toolOps : undefined,
    candidateDevis,
    diff,
    applied,
    versionNum,
    catalogResults: catalogResults.length > 0 ? catalogResults : undefined,
  };

  return NextResponse.json(result);
}
