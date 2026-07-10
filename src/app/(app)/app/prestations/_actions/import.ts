"use server";

import Anthropic from "@anthropic-ai/sdk";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/ratelimit";
import { AI_MODEL, AI_MAX_TOKENS } from "@/lib/ai/config";
import {
  IMPORT_PRESTATIONS_TOOL_SCHEMA,
  RawParsedPrestationSchema,
  ParsedPrestationSchema,
  parsePriceFr,
  normalizeUnite,
  buildImportPrestationsSystemPrompt,
  MAX_IMPORT_PRESTATIONS,
  IMPORT_TEXT_MIN,
  IMPORT_TEXT_MAX,
  type ParsedPrestation,
} from "@/lib/ai/import-prestations";

export type ParseResult =
  | { success: true; prestations: ParsedPrestation[] }
  | { success: false; error: string };

/**
 * Parse une grille tarifaire collée en prestations structurées (tool_use forcé).
 * Ne sauvegarde rien : renvoie la liste pour revue/correction par l'artisan.
 */
export async function parsePrestations(text: string): Promise<ParseResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { success: false, error: "Non authentifié" };

  const clean = (text ?? "").trim();
  if (clean.length < IMPORT_TEXT_MIN) {
    return { success: false, error: "Colle d'abord ta grille tarifaire (quelques lignes suffisent)." };
  }
  if (clean.length > IMPORT_TEXT_MAX) {
    return { success: false, error: "Texte trop long — colle-le en plusieurs fois (max ~20 000 caractères)." };
  }

  const { allowed } = await checkRateLimit(user.id);
  if (!allowed) {
    return { success: false, error: "Limite atteinte — réessaie plus tard." };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { success: false, error: "Import IA indisponible (clé Anthropic non configurée)." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("metier")
    .eq("id", user.id)
    .single();

  const client = new Anthropic({ apiKey });
  const startedAt = Date.now();
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    const response = await client.messages.create({
      model: AI_MODEL,
      max_tokens: AI_MAX_TOKENS.importPrestations,
      // Prompt stable entre imports → mis en cache pour réduire les tokens facturés.
      system: [
        {
          type: "text",
          text: buildImportPrestationsSystemPrompt(profile?.metier ?? undefined),
          cache_control: { type: "ephemeral" },
        },
      ],
      tools: [
        {
          name: "import_prestations",
          description: "Enregistre les prestations extraites de la grille tarifaire.",
          input_schema: IMPORT_PRESTATIONS_TOOL_SCHEMA,
        },
      ],
      tool_choice: { type: "tool", name: "import_prestations" },
      messages: [
        {
          role: "user",
          content: `Voici ma grille tarifaire à importer :\n\n${clean}`,
        },
      ],
    });

    inputTokens = response.usage.input_tokens;
    outputTokens = response.usage.output_tokens;

    const toolBlock = response.content.find((b) => b.type === "tool_use");
    if (!toolBlock || toolBlock.type !== "tool_use") {
      throw new Error("Aucune prestation structurée renvoyée");
    }

    // Parsing résilient PAR LIGNE : une entrée invalide ne fait pas échouer tout l'import.
    const rawInput = toolBlock.input as { prestations?: unknown[] };
    const items = Array.isArray(rawInput?.prestations) ? rawInput.prestations : null;
    if (!items) {
      throw Object.assign(new Error("Sortie IA invalide"), { _validation: true });
    }

    let dropped = 0;
    const prestations: ParsedPrestation[] = [];
    for (const item of items.slice(0, MAX_IMPORT_PRESTATIONS)) {
      const r = RawParsedPrestationSchema.safeParse(item);
      if (!r.success) {
        dropped += 1;
        continue;
      }
      const p = r.data;
      prestations.push({
        nom: p.nom,
        categorie: p.categorie ?? null,
        // Unité normalisée (m2/M²/pièce… → barème) — jamais d'échec sur l'unité.
        unite: normalizeUnite(p.unite),
        // Prix : nombre du modèle, sinon parsing FR du prix brut (prix_texte).
        prix_mo_unitaire_ht: p.prix_mo_unitaire_ht ?? parsePriceFr(p.prix_texte),
        temps_minutes_par_unite: p.temps_minutes_par_unite ?? null,
      });
    }

    // Diagnostic (Vercel logs) : combien parsées, combien avec prix, combien ignorées.
    const avecPrix = prestations.filter((p) => p.prix_mo_unitaire_ht != null).length;
    console.log(
      `[parsePrestations] user=${user.id.slice(0, 8)} parsed=${prestations.length} avecPrix=${avecPrix} dropped=${dropped}`
    );

    await logRun(supabase, user.id, inputTokens, outputTokens, startedAt, "success");

    return { success: true, prestations };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await logRun(supabase, user.id, inputTokens, outputTokens, startedAt, "error", msg);
    console.error("[parsePrestations] error:", msg);
    // Sortie IA mal formée vs erreur de service : message adapté pour orienter l'artisan.
    const isValidation =
      err instanceof Error && (err as { _validation?: boolean })._validation === true;
    return {
      success: false,
      error: isValidation
        ? "L'IA a mal interprété le texte. Réessaie, ou colle une liste plus simple : une prestation et un prix par ligne."
        : "L'analyse a échoué (service momentanément indisponible). Réessaie dans un instant.",
    };
  }
}

const SaveSchema = z.object({
  prestations: z.array(ParsedPrestationSchema).min(1).max(MAX_IMPORT_PRESTATIONS),
});

export type SaveResult =
  | { success: true; count: number }
  | { success: false; error: string };

/** Insère en bloc les prestations validées par l'artisan dans son catalogue. */
export async function saveParsedPrestations(
  prestations: ParsedPrestation[]
): Promise<SaveResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { success: false, error: "Non authentifié" };

  const parsed = SaveSchema.safeParse({ prestations });
  if (!parsed.success) {
    return { success: false, error: "Aucune prestation valide à enregistrer." };
  }

  const rows = parsed.data.prestations.map((p) => ({
    artisan_id: user.id,
    nom: p.nom,
    categorie: p.categorie ?? null,
    unite: p.unite,
    prix_mo_unitaire_ht: p.prix_mo_unitaire_ht ?? null,
    temps_minutes_par_unite: p.temps_minutes_par_unite ?? null,
    materiaux_associes: [],
    actif: true,
  }));

  const { error } = await supabase.from("prestations_catalogue").insert(rows);
  if (error) {
    // On logue le détail côté serveur, mais on ne renvoie pas l'erreur DB brute au client.
    console.error("[saveParsedPrestations] insert échoué:", error.message);
    return { success: false, error: "Enregistrement impossible. Réessaie dans un instant." };
  }

  revalidatePath("/app/prestations");
  return { success: true, count: rows.length };
}

/** Trace l'appel IA dans `agent_runs` (coût/observabilité), sans jamais throw. */
async function logRun(
  supabase: Awaited<ReturnType<typeof createClient>>,
  artisanId: string,
  inputTokens: number,
  outputTokens: number,
  startedAt: number,
  status: "success" | "error",
  errorMessage?: string
): Promise<void> {
  try {
    await supabase.from("agent_runs").insert({
      artisan_id: artisanId,
      mode: "import_prestations",
      model: AI_MODEL,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      duration_ms: Date.now() - startedAt,
      status,
      error_message: errorMessage,
    });
  } catch {
    // L'observabilité ne doit jamais casser l'action.
  }
}
