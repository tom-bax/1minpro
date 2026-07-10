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
              "Prix unitaire HT indiqué. Omettre si aucun prix n'est lisible pour cette ligne.",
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
2. **Prix HT.** Considère les prix comme HT, sauf mention « TTC » explicite. Si une ligne n'a aucun prix lisible, laisse le prix vide (ne le devine pas).
3. **Unité la plus proche** parmi m², ml, u, forfait, h, m³, kg (« m2 » → m², « mètre linéaire » → ml, « pièce »/« unité » → u, « à l'heure » → h).
4. **Intitulés propres et professionnels**, prêts à figurer sur un devis.
5. **Catégorise** quand le texte le permet, sinon laisse vide.
6. **Ignore** en-têtes, totaux, sous-totaux, TVA, remises, mentions légales, coordonnées et tout ce qui n'est pas une prestation.
7. **Fusionne** les doublons évidents (même prestation répétée).`;
}
