import { z } from "zod";
import { UNITES } from "@/types/devis";

/**
 * Import express « TES prix » — couche pure (schémas + prompt), testable sans I/O.
 *
 * L'artisan colle sa grille tarifaire (Excel, Word, PDF, vieux devis) ; Claude la
 * parse en prestations structurées via `tool_use`. Remplir le catalogue **allume
 * le wedge** : dès que `prestations_catalogue` n'est plus vide (et `taux_horaire`
 * renseigné), la génération bascule sur le prompt calibré « TES prix » au lieu de
 * prix de marché génériques (cf. `generate.ts`).
 *
 * Le parsing extrait uniquement ce qui est présent dans le texte — jamais de prix
 * inventé — puis la sortie est re-validée (Zod) avant d'être proposée à la revue.
 */

/** Garde-fou coût/abus : plafond de prestations importées en une passe. */
export const MAX_IMPORT_PRESTATIONS = 60;

/** Longueur de texte collé acceptée (borne les tokens d'entrée). */
export const IMPORT_TEXT_MIN = 10;
export const IMPORT_TEXT_MAX = 20_000;

/** Une prestation extraite de la grille tarifaire collée. */
export const ParsedPrestationSchema = z.object({
  nom: z.string().min(1).max(200),
  categorie: z.string().max(80).nullish(),
  unite: z.enum(UNITES),
  /** Prix unitaire HT lu dans le texte ; `null` si aucun prix lisible sur la ligne. */
  prix_mo_unitaire_ht: z.number().nonnegative().nullish(),
  /** Temps de pose en minutes/unité, si le texte l'indique. */
  temps_minutes_par_unite: z.number().positive().nullish(),
});
export type ParsedPrestation = z.infer<typeof ParsedPrestationSchema>;

export const ParsedPrestationsSchema = z.object({
  prestations: z.array(ParsedPrestationSchema).max(MAX_IMPORT_PRESTATIONS),
});

/**
 * Extrait un prix numérique d'un fragment texte français : « 24,50 €/m² » → 24.5,
 * « 35€HT » → 35, « 1 250,00 » → 1250, « à partir de 30 € » → 30. `null` si aucun nombre.
 * Robuste aux séparateurs FR (espace / point de milliers, virgule décimale).
 */
export function parsePriceFr(raw: string | null | undefined): number | null {
  if (!raw) return null;
  // Isole le PREMIER nombre (le prix) et ignore l'unité, la fourchette et le texte qui
  // suivent : « 24,50 €/m² » → 24.5, « 24€/m2 » → 24, « de 35 à 45 € » → 35, « 6 €/ml » → 6.
  const m = raw.match(/\d[\d\s.,]*/);
  if (!m) return null;
  let s = m[0].replace(/\s/g, "").replace(/[.,]$/, ""); // milliers FR + séparateur traînant
  const hasDot = s.includes(".");
  const hasComma = s.includes(",");
  if (hasDot && hasComma) {
    s = s.replace(/\./g, "").replace(",", "."); // « 1.250,50 » → 1250.50
  } else if (hasComma) {
    s = s.replace(",", "."); // décimale FR
  } else if (hasDot) {
    // Un seul point : milliers (« 1.250 » → 1250) si 3 chiffres après, sinon décimale (« 24.50 »).
    const parts = s.split(".");
    if (parts.length === 2 && parts[1].length === 3) s = parts.join("");
  }
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export type Unite = (typeof UNITES)[number];

/**
 * Normalise une unité écrite librement (« m2 », « M² », « ML », « pièce », « ens »…)
 * vers le barème `UNITES`. Défaut « u » si inconnue — l'artisan corrige à la revue.
 * Évite qu'une unité hors barème fasse échouer l'import entier.
 */
export function normalizeUnite(raw: string | null | undefined): Unite {
  const s = (raw ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // accents
    .replace(/²/g, "2")
    .replace(/³/g, "3")
    .replace(/[\s.]/g, ""); // espaces, points
  if (["m2", "metrecarre", "metrecarres"].includes(s)) return "m²";
  if (["m3", "metrecube", "metrecubes"].includes(s)) return "m³";
  if (["ml", "metrelineaire", "metrelin", "metreslineaires"].includes(s)) return "ml";
  if (["h", "heure", "heures", "hr", "hres"].includes(s)) return "h";
  if (["kg", "kilo", "kilos", "kilogramme", "kilogrammes"].includes(s)) return "kg";
  if (["forfait", "ft", "ff", "fft", "ens", "ensemble", "lot", "global"].includes(s))
    return "forfait";
  return "u"; // u, unite, piece, pce, pc, qte… et tout le reste
}

/**
 * Sortie **brute** du modèle : comme `ParsedPrestation`, mais `unite` acceptée librement
 * (normalisée serveur) et `prix_texte` (le prix tel qu'écrit). Le serveur résout le prix =
 * `prix_mo_unitaire_ht ?? parsePriceFr(prix_texte)` — rattrape les formats FR mal convertis.
 */
export const RawParsedPrestationSchema = ParsedPrestationSchema.extend({
  unite: z.string().min(1),
  prix_texte: z.string().max(60).nullish(),
});
export type RawParsedPrestation = z.infer<typeof RawParsedPrestationSchema>;

export const RawParsedPrestationsSchema = z.object({
  prestations: z.array(RawParsedPrestationSchema).max(MAX_IMPORT_PRESTATIONS),
});

/**
 * Résout la sortie **brute** du modèle en prestations prêtes à sauvegarder — **pur, testable**.
 * Par ligne : valide (ignore si invalide → `dropped`), normalise l'unité, résout le prix
 * (`prix_mo_unitaire_ht ?? parsePriceFr(prix_texte)`). Plafonné à `MAX_IMPORT_PRESTATIONS`.
 * Prouve tout le pipeline d'import sauf l'extraction du modèle (non testable hors ligne).
 */
export function resolveImportedPrestations(rawItems: unknown[]): {
  prestations: ParsedPrestation[];
  /** Lignes écartées parce qu'inexploitables (nom absent, unité non reconnue…). */
  dropped: number;
  /**
   * Lignes coupées par le plafond `MAX_IMPORT_PRESTATIONS`.
   *
   * Elles étaient jusqu'ici jetées SANS ÊTRE COMPTÉES : `dropped` ne recensait
   * que les lignes invalides. Un artisan qui collait 90 prestations en voyait
   * 60, sans le moindre signe que les 30 autres avaient disparu — puis se
   * demandait pourquoi l'IA chiffrait certains postes hors de ses prix. Sur le
   * cœur de la promesse (« TES prix »), c'est la perte qu'on peut le moins se
   * permettre de taire.
   */
  tronques: number;
} {
  let dropped = 0;
  const tronques = Math.max(0, rawItems.length - MAX_IMPORT_PRESTATIONS);
  const prestations: ParsedPrestation[] = [];
  for (const item of rawItems.slice(0, MAX_IMPORT_PRESTATIONS)) {
    const r = RawParsedPrestationSchema.safeParse(item);
    if (!r.success) {
      dropped += 1;
      continue;
    }
    const p = r.data;
    prestations.push({
      nom: p.nom,
      categorie: p.categorie ?? null,
      unite: normalizeUnite(p.unite),
      prix_mo_unitaire_ht: p.prix_mo_unitaire_ht ?? parsePriceFr(p.prix_texte),
      temps_minutes_par_unite: p.temps_minutes_par_unite ?? null,
    });
  }
  return { prestations, dropped, tronques };
}

/**
 * Ce qu'il faut dire à l'artisan quand l'import n'a pas tout retenu — **pur**.
 *
 * Deux pertes possibles, deux causes, deux gestes différents : recoller la
 * suite de la grille, ou vérifier les lignes sans montant. Un message qui les
 * mélangerait ne servirait à rien.
 */
export function messagePertesImport(
  retenues: number,
  dropped: number,
  tronques: number
): string | null {
  const parts: string[] = [];

  if (tronques > 0) {
    parts.push(
      `${retenues} prestations retenues sur ${retenues + dropped + tronques} : l'import en ` +
        `traite ${MAX_IMPORT_PRESTATIONS} à la fois. Recolle la suite de ta grille pour ajouter le reste.`
    );
  }
  if (dropped > 0) {
    parts.push(
      `${dropped} ligne${dropped > 1 ? "s" : ""} sans prix exploitable ` +
        `${dropped > 1 ? "ont" : "a"} été ignorée${dropped > 1 ? "s" : ""} — vérifie qu'un montant y figure.`
    );
  }

  return parts.length ? parts.join(" ") : null;
}

/** Schéma d'entrée de l'outil Anthropic `import_prestations` (tool_use forcé). */
export const IMPORT_PRESTATIONS_TOOL_SCHEMA = {
  type: "object" as const,
  properties: {
    prestations: {
      type: "array",
      description: "Une entrée par prestation chiffrée trouvée dans le texte.",
      items: {
        type: "object",
        properties: {
          nom: {
            type: "string",
            description:
              "Intitulé clair et professionnel (ex: 'Fourniture et pose placo BA13 — 1 face').",
          },
          categorie: {
            type: "string",
            description:
              "Regroupement si le texte le suggère (ex: 'Cloisons', 'Plafonds', 'Isolation'). Omettre sinon.",
          },
          unite: {
            type: "string",
            enum: [...UNITES],
            description:
              "Unité de facturation la plus proche : m² (surfaces), ml (linéaires), u (pièces), forfait, h, m³, kg.",
          },
          prix_mo_unitaire_ht: {
            type: "number",
            description:
              "Prix unitaire HT en NOMBRE (ex: 24.5). Convertis le format français (24,50 → 24.5). Omettre seulement si la ligne n'a aucun prix.",
          },
          prix_texte: {
            type: "string",
            description:
              "Le prix EXACTEMENT tel qu'écrit dans le texte (ex: '24,50 €/m²', '35€HT'). Remplis-le pour CHAQUE ligne qui a un prix — c'est la source de secours si le nombre est mal converti.",
          },
          temps_minutes_par_unite: {
            type: "number",
            description: "Temps de pose en minutes par unité, uniquement si indiqué.",
          },
        },
        required: ["nom", "unite"],
      },
    },
  },
  required: ["prestations"],
};

/** System prompt du parseur d'import — pur (aucune I/O), donc testable. */
export function buildImportPrestationsSystemPrompt(metier?: string): string {
  const metierStr = metier ? ` ${metier}` : "";
  return `Tu aides un artisan${metierStr} français à importer sa grille tarifaire dans son catalogue de prestations.

On te donne un texte brut, copié depuis un Excel, un Word, un PDF ou un ancien devis. Extrais chaque prestation chiffrée en un poste structuré, via l'outil fourni.

## RÈGLES ABSOLUES
1. **N'extrais QUE ce qui est présent.** N'invente jamais une prestation ni un prix absent du texte.
2. **Extrais le prix de CHAQUE ligne qui en a un.** Remplis \`prix_texte\` avec le prix tel qu'écrit (ex: « 24,50 €/m² ») ET \`prix_mo_unitaire_ht\` avec le nombre converti (24.5). Prix HT sauf mention « TTC » explicite. Si c'est une fourchette (« 30 à 45 € »), prends le prix le plus bas. Ne laisse le prix vide QUE si la ligne n'a vraiment aucun chiffre de prix.
3. **Unité la plus proche** parmi m², ml, u, forfait, h, m³, kg (« m2 » → m², « mètre linéaire » → ml, « pièce »/« unité » → u, « à l'heure » → h).
4. **Intitulés propres et professionnels**, prêts à figurer sur un devis.
5. **Catégorise** quand le texte le permet, sinon laisse vide.
6. **Ignore** en-têtes, totaux, sous-totaux, TVA, remises, mentions légales, coordonnées et tout ce qui n'est pas une prestation.
7. **Fusionne** les doublons évidents (même prestation répétée).

## EXEMPLE
Ligne : « Pose placo BA13 1 face .......... 24,50 €/m² »
→ nom: « Fourniture et pose placo BA13 — 1 face », categorie: « Cloisons », unite: « m² », prix_texte: « 24,50 €/m² », prix_mo_unitaire_ht: 24.5`;
}
