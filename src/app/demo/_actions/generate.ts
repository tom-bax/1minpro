"use server";

// Server Action de la démo publique. AUTONOME : aucune auth, aucun accès DB,
// aucune dépendance à env.ts. Utilise Claude si ANTHROPIC_API_KEY est présent,
// sinon repli sur le moteur déterministe (src/lib/demo/generator.ts).
// Garantie : ne renvoie JAMAIS d'échec — toujours un devis crédible.
//
// Capacités : analyse de PHOTOS du chantier (Claude vision) + application des
// TARIFS personnalisés appris de l'artisan (priceOverrides).

import { cookies, headers } from "next/headers";
import { consumeDemoIpQuota } from "@/lib/demo/ip-throttle";

/** IP de l'appelant, telle que transmise par le proxy Vercel. */
async function readClientIp(): Promise<string> {
  try {
    const h = await headers();
    return (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() ?? "";
  } catch {
    return "";
  }
}
import Anthropic from "@anthropic-ai/sdk";
import { createAnthropicClient } from "@/lib/ai/client";
import { AI_TIMEOUT_MS } from "@/lib/ai/config";
import {
  ANTHROPIC_TOOL_INPUT_SCHEMA,
  type DevisContenu,
  type LigneDevis,
} from "@/types/devis";
import { computeTotals } from "@/lib/devis/totals";
import {
  buildDemoDevis,
  tvaContextForPrompt,
  type DemoDevis,
} from "@/lib/demo/generator";
import { getTrade } from "@/lib/demo/trades";

const MODEL = "claude-sonnet-4-6";

// ── Limite d'usage : 3 devis max par utilisateur (compteur cookie côté serveur).
// Protège le coût API même si le localStorage est vidé. Réinitialisable par Tom.
const DEMO_DEVIS_LIMIT = 3;
const DEMO_COUNT_COOKIE = "demo_devis_count";

async function readCount(): Promise<number> {
  const jar = await cookies();
  const n = Number.parseInt(jar.get(DEMO_COUNT_COOKIE)?.value ?? "0", 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

async function writeCount(n: number): Promise<void> {
  const jar = await cookies();
  jar.set(DEMO_COUNT_COOKIE, String(n), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

/** Réinitialise le compteur (usage présentateur : entre deux artisans). */
export async function resetDemoLimit(): Promise<{ ok: true }> {
  await writeCount(0);
  return { ok: true };
}

/** Compteur courant (pour afficher « il te reste X devis » sans en consommer). */
export async function getDemoUsage(): Promise<{ used: number; remaining: number; limit: number }> {
  const used = await readCount();
  return { used, remaining: Math.max(0, DEMO_DEVIS_LIMIT - used), limit: DEMO_DEVIS_LIMIT };
}

export interface DemoImagePayload {
  base64: string;
  mediaType: string;
}

export interface GenerateDemoInput {
  tradeId: string;
  description: string;
  entreprise?: string;
  /** Photos du chantier (analysées par l'IA si une clé est configurée). */
  images?: DemoImagePayload[];
  /** Prix personnalisés appris de l'artisan : { refPrestation: prixHT }. */
  priceOverrides?: Record<string, number>;
}

export interface GenerateDemoResult {
  /** null si la limite est atteinte. */
  devis: DemoDevis | null;
  source: "ai" | "demo";
  /** Vrai si au moins une photo a été analysée par l'IA. */
  usedVision: boolean;
  durationMs: number;
  /** Vrai si la limite de 3 devis est atteinte (aucun devis généré). */
  limited: boolean;
  /** Devis restants après cet appel. */
  remaining: number;
}

function learnedPricesBlock(
  tradeId: string,
  overrides: Record<string, number>
): string {
  const keys = Object.keys(overrides);
  if (keys.length === 0) return "";
  const trade = getTrade(tradeId);
  if (!trade) return "";
  const lines = trade.catalogue
    .filter((i) => overrides[i.ref] != null)
    .map((i) => `- ${i.designation} : ${overrides[i.ref]}€ HT / ${i.unite}`);
  if (lines.length === 0) return "";
  return `\n\n## TARIFS HABITUELS DE CET ARTISAN (à respecter en priorité)\n${lines.join(
    "\n"
  )}`;
}

function buildSystemPrompt(
  tradeLabel: string,
  tvaInfo: ReturnType<typeof tvaContextForPrompt>,
  hasImages: boolean,
  learnedBlock: string
): string {
  const { decision } = tvaInfo;
  return `Tu es un assistant expert en devis pour artisans du bâtiment français, spécialité ${tradeLabel}. Tu rédiges un devis professionnel, clair et juridiquement cohérent.

## RÈGLES
1. Prix unitaires HT réalistes pour la France métropolitaine, tarifs 2025, cohérents avec le métier de ${tradeLabel}.
2. Sépare la dépose/préparation, la fourniture+pose et la finition sur des lignes distinctes.
3. Intitulés professionnels et précis ("Fourniture et pose…", pas "truc mur").
4. Unités correctes : m² pour les surfaces, ml pour les linéaires, u à la pièce, forfait pour l'indivisible, h pour la main d'œuvre.
5. Quantités réalistes ; applique un coefficient de perte (~5%) aux prestations surfaciques.
6. TVA par défaut : ${decision.taux}% — ${decision.justification} (${decision.baseJuridique}). Utilise 5,5% UNIQUEMENT pour l'amélioration énergétique (isolation, doublage thermique, pompe à chaleur, chaudière performante) sur logement existant.
7. NE CALCULE PAS les totaux : ils sont calculés côté serveur. Donne uniquement le prix unitaire HT par ligne.
8. Au moins 3 lignes, au plus 12.${
    hasImages
      ? "\n9. PHOTOS FOURNIES : analyse-les pour identifier la nature des travaux, l'état existant, les surfaces et contraintes visibles, et chiffre en conséquence. Mentionne dans description_travaux ce que tu as déduit des photos."
      : ""
  }${learnedBlock}`;
}

async function generateWithClaude(
  input: GenerateDemoInput,
  apiKey: string
): Promise<{ devis: DemoDevis; usedVision: boolean }> {
  const trade = getTrade(input.tradeId);
  const tradeLabel = trade?.label ?? "bâtiment";
  const tvaInfo = tvaContextForPrompt(input.description);
  const overrides = input.priceOverrides ?? {};
  const images = (input.images ?? []).slice(0, 3);

  const client = createAnthropicClient(apiKey, AI_TIMEOUT_MS.demo);

  const userContent: Anthropic.ContentBlockParam[] = [];
  for (const img of images) {
    userContent.push({
      type: "image",
      source: {
        type: "base64",
        media_type: img.mediaType as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
        data: img.base64,
      },
    });
  }
  userContent.push({
    type: "text",
    text:
      `Description du chantier : ${input.description}\n\n` +
      (images.length
        ? `${images.length} photo(s) du chantier sont jointes ci-dessus. `
        : "") +
      "Génère le devis le plus précis et professionnel possible.",
  });

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 3072,
    system: [
      {
        type: "text",
        text: buildSystemPrompt(tradeLabel, tvaInfo, images.length > 0, learnedPricesBlock(input.tradeId, overrides)),
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: [
      {
        name: "create_devis",
        description: "Génère un devis structuré à partir de la description et des éventuelles photos",
        input_schema: ANTHROPIC_TOOL_INPUT_SCHEMA,
      },
    ],
    tool_choice: { type: "tool", name: "create_devis" },
    messages: [{ role: "user", content: userContent }],
  });

  const toolBlock = response.content.find((b) => b.type === "tool_use");
  if (!toolBlock || toolBlock.type !== "tool_use") {
    throw new Error("Réponse IA sans devis structuré");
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

  if (!Array.isArray(raw.lignes) || raw.lignes.length === 0) {
    throw new Error("Devis IA vide");
  }

  const { lignesWithTotals, total_ht, total_tva, total_ttc } = computeTotals(
    raw.lignes.map((l) => ({
      description: l.description,
      quantite: l.quantite,
      unite: l.unite as LigneDevis["unite"],
      prix_unitaire_ht: l.prix_unitaire_ht,
      tva: l.tva as LigneDevis["tva"],
    }))
  );

  // Squelette déterministe pour les métadonnées (artisan, n°, mentions).
  const skeleton = buildDemoDevis(input.tradeId, input.description, {
    entreprise: input.entreprise,
    source: "ai",
    priceOverrides: overrides,
  });

  const tauxPresents = new Set(lignesWithTotals.map((l) => l.tva));

  const contenu: DevisContenu = {
    titre: raw.titre || skeleton.contenu.titre,
    description_travaux: raw.description_travaux || input.description,
    lignes: lignesWithTotals as LigneDevis[],
    total_ht,
    total_tva,
    total_ttc,
    conditions: raw.conditions || skeleton.contenu.conditions,
    delai_realisation: raw.delai_realisation || skeleton.contenu.delai_realisation,
    validite_jours: raw.validite_jours ?? 30,
  };

  return {
    devis: { ...skeleton, source: "ai", contenu, tvaMultiple: tauxPresents.size > 1 },
    usedVision: images.length > 0,
  };
}

export async function generateDemoDevis(
  input: GenerateDemoInput
): Promise<GenerateDemoResult> {
  const startedAt = Date.now();

  // ── Limite : 3 devis max par utilisateur ────────────────────────────────
  const used = await readCount();
  if (used >= DEMO_DEVIS_LIMIT) {
    return {
      devis: null,
      source: "demo",
      usedVision: false,
      durationMs: 0,
      limited: true,
      remaining: 0,
    };
  }

  const description = (input.description ?? "").trim();
  const trade = getTrade(input.tradeId);

  // Si aucune description ET pas de photo, on part d'un exemple du métier.
  const hasImages = (input.images ?? []).length > 0;
  const effectiveDescription =
    description.length >= 4
      ? description
      : hasImages
        ? "Travaux à chiffrer d'après les photos du chantier."
        : trade?.examples[0] ?? "Travaux de rénovation.";

  // Garde-fou de coût sur endpoint PUBLIC : le compteur cookie se contourne
  // (navigation privée, script). Au-delà du quota par IP, on sert le repli
  // déterministe — le visiteur obtient toujours un devis, sans appel IA facturé.
  const ipQuota = consumeDemoIpQuota(await readClientIp());
  if (!ipQuota.allowed) {
    console.warn("[generateDemoDevis] quota IP atteint — repli déterministe");
  }
  const apiKey = ipQuota.allowed ? process.env.ANTHROPIC_API_KEY : undefined;

  let devis: DemoDevis;
  let source: "ai" | "demo" = "demo";
  let usedVision = false;

  if (apiKey) {
    try {
      const res = await generateWithClaude(
        { ...input, description: effectiveDescription },
        apiKey
      );
      devis = res.devis;
      usedVision = res.usedVision;
      source = "ai";
    } catch (err) {
      console.error("[generateDemoDevis] repli moteur déterministe:", err);
      devis = buildDemoDevis(input.tradeId, effectiveDescription, {
        entreprise: input.entreprise,
        source: "demo",
        priceOverrides: input.priceOverrides,
      });
    }
  } else {
    devis = buildDemoDevis(input.tradeId, effectiveDescription, {
      entreprise: input.entreprise,
      source: "demo",
      priceOverrides: input.priceOverrides,
    });
  }

  // Devis produit → on décompte.
  const next = used + 1;
  await writeCount(next);

  return {
    devis,
    source,
    usedVision,
    durationMs: Date.now() - startedAt,
    limited: false,
    remaining: Math.max(0, DEMO_DEVIS_LIMIT - next),
  };
}
