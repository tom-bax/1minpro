"use server";

import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/ratelimit";
import {
  ANTHROPIC_TOOL_INPUT_SCHEMA,
  DevisContenu,
  computeTotals,
} from "@/types/devis";

const MODEL = "claude-sonnet-4-6";

type GenerateResult =
  | { success: true; devis: DevisContenu; inputTokens: number; outputTokens: number }
  | { success: false; error: string; code?: "rate_limit" | "auth" | "ai" | "validation" };

export async function generateDevis(description: string): Promise<GenerateResult> {
  // ── Auth ──────────────────────────────────────────────────────────────────
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: "Non authentifié", code: "auth" };
  }

  // ── Rate limit ────────────────────────────────────────────────────────────
  const { allowed, remaining } = await checkRateLimit(user.id);
  if (!allowed) {
    return {
      success: false,
      error: `Limite atteinte — 20 générations par 24h. Réessaie demain.`,
      code: "rate_limit",
    };
  }

  // ── Profil artisan (contexte pour le prompt) ──────────────────────────────
  const { data: profile } = await supabase
    .from("profiles")
    .select("metier, tva_default, marge_default")
    .eq("id", user.id)
    .single();

  const metierContext = profile?.metier
    ? `L'artisan est ${profile.metier}.`
    : "";
  const tvaSuggestion = profile?.tva_default
    ? `TVA par défaut : ${profile.tva_default}%.`
    : "";

  // ── Anthropic ─────────────────────────────────────────────────────────────
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      success: false,
      error: "Clé API Anthropic manquante — configure ANTHROPIC_API_KEY dans .env.local",
      code: "ai",
    };
  }

  const client = new Anthropic({ apiKey });
  const startedAt = Date.now();

  let inputTokens = 0;
  let outputTokens = 0;
  let agentRunStatus: "success" | "error" = "error";
  let agentRunError: string | undefined;

  try {
    const systemPrompt = `Tu es un assistant expert en devis pour artisans du bâtiment français.
${metierContext}
${tvaSuggestion}

Règles :
- Prix unitaires réalistes pour la France métropolitaine (tarifs 2025)
- Sépare main d'œuvre et fournitures quand c'est pertinent
- TVA 10% pour travaux de rénovation, 20% pour neuf, 5.5% pour économies d'énergie
- Intitulés de lignes clairs et professionnels
- Quantités et unités précises
- Ne fournis PAS les totaux : ils seront calculés côté serveur`;

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 4096,
      system: systemPrompt,
      tools: [
        {
          name: "create_devis",
          description: "Génère un devis structuré à partir de la description des travaux",
          input_schema: ANTHROPIC_TOOL_INPUT_SCHEMA,
        },
      ],
      tool_choice: { type: "tool", name: "create_devis" },
      messages: [
        {
          role: "user",
          content: `Génère un devis pour : ${description}`,
        },
      ],
    });

    inputTokens = response.usage.input_tokens;
    outputTokens = response.usage.output_tokens;

    // Extraire le tool_use block
    const toolBlock = response.content.find((b) => b.type === "tool_use");
    if (!toolBlock || toolBlock.type !== "tool_use") {
      throw new Error("L'IA n'a pas retourné de devis structuré");
    }

    const raw = toolBlock.input as {
      titre: string;
      description_travaux: string;
      lignes: Array<{
        description: string;
        quantite: number;
        unite: string;
        prix_unitaire_ht: number;
        tva: number;
      }>;
      conditions?: string;
      delai_realisation?: string;
      validite_jours?: number;
    };

    // Calculer les totaux côté serveur (pas confiance aux calculs de l'IA)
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

    agentRunStatus = "success";

    // ── Log agent_run ────────────────────────────────────────────────────────
    await supabase.from("agent_runs").insert({
      artisan_id: user.id,
      mode: "generate_devis",
      model: MODEL,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      duration_ms: Date.now() - startedAt,
      status: agentRunStatus,
    });

    console.log(
      `[generateDevis] user=${user.id.slice(0, 8)} tokens=${inputTokens}+${outputTokens} remaining=${remaining}`
    );

    return { success: true, devis, inputTokens, outputTokens };
  } catch (err) {
    agentRunError = err instanceof Error ? err.message : String(err);
    agentRunStatus = "error";

    await supabase.from("agent_runs").insert({
      artisan_id: user.id,
      mode: "generate_devis",
      model: MODEL,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      duration_ms: Date.now() - startedAt,
      status: agentRunStatus,
      error_message: agentRunError,
    });

    console.error("[generateDevis] error:", agentRunError);

    return {
      success: false,
      error: "Erreur lors de la génération. Réessaie dans un instant.",
      code: "ai",
    };
  }
}
