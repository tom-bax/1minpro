import { z } from "zod";
import { DevisContenuSchema, type DevisContenu } from "@/types/devis";

/**
 * Brouillon du devis en cours de relecture — **encodage/décodage purs**.
 *
 * POURQUOI. Entre la génération et l'enregistrement, le devis n'existe que dans
 * l'état React. Or c'est précisément le moment où l'artisan est sur un chantier :
 * il génère (30 à 60 secondes d'IA), un client l'appelle, il bascule d'appli. iOS
 * décharge l'onglet sous pression mémoire ; au retour, la page se recharge et
 * tout est perdu. Il doit tout redécrire — et il a consommé une génération de son
 * quota pour rien.
 *
 * Le brouillon est rangé dans le `sessionStorage`, qui survit exactement à ce
 * scénario (l'onglet est déchargé, pas fermé) sans traîner ensuite : sur un
 * téléphone partagé ou après déconnexion, rien ne subsiste d'une session à
 * l'autre. Un TTL borne le reste.
 *
 * Tout ce qui est relu est **revalidé par le schéma** : un contenu tronqué ou
 * d'une version antérieure est ignoré, jamais affiché à moitié.
 */

export const DRAFT_STORAGE_KEY = "1minpro.devis.brouillon";

/** Au-delà, le brouillon est périmé : on ne ressuscite pas un devis d'hier. */
export const DRAFT_TTL_MS = 6 * 60 * 60 * 1000;

const DraftSchema = z.object({
  /** Incrémenter dès que la forme change : les brouillons plus anciens sont jetés. */
  version: z.literal(1),
  savedAt: z.number().int().positive(),
  /** Proposition brute de l'IA — sert à mesurer l'écart « TES prix » à l'enregistrement. */
  proposition: DevisContenuSchema.nullable(),
  /** Devis tel que l'artisan l'a édité. */
  edited: DevisContenuSchema,
});

export type DevisDraft = z.infer<typeof DraftSchema>;

export function encodeDraft(
  edited: DevisContenu,
  proposition: DevisContenu | null,
  now: number
): string {
  return JSON.stringify({
    version: 1,
    savedAt: now,
    proposition,
    edited,
  } satisfies DevisDraft);
}

/**
 * Relit un brouillon, ou `null` s'il est absent, illisible, d'une autre version
 * ou périmé. Ne jette jamais : un stockage corrompu ne doit pas casser la page.
 */
export function decodeDraft(raw: string | null | undefined, now: number): DevisDraft | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = DraftSchema.safeParse(parsed);
  if (!result.success) return null;

  const age = now - result.data.savedAt;
  // Un `savedAt` dans le futur trahit une horloge changée : on ne s'y fie pas.
  if (age < 0 || age > DRAFT_TTL_MS) return null;

  return result.data;
}

/** « il y a 3 minutes » — pour dire à l'artisan d'où sort ce qu'il voit. */
export function draftAgeLabel(savedAt: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - savedAt) / 60_000);
  if (minutes < 1) return "à l’instant";
  if (minutes === 1) return "il y a 1 minute";
  if (minutes < 60) return `il y a ${minutes} minutes`;
  const heures = Math.floor(minutes / 60);
  return heures === 1 ? "il y a 1 heure" : `il y a ${heures} heures`;
}
