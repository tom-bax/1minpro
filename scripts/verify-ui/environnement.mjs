/**
 * Quel environnement le serveur mesuré doit-il voir ? — **pur et testable**.
 *
 * POURQUOI CETTE DÉCISION EST ISOLÉE. Sans identifiants du socle local,
 * l'application mesurée lit `.env.local` — des valeurs de remplacement — et la
 * connexion échoue. Le message d'échec accusait alors le socle et proposait de
 * le réinitialiser : la suite désignait la mauvaise cause, sur un socle
 * parfaitement posé. Deux exécutions complètes ont été perdues dessus, chacune
 * précédée d'un build.
 *
 * La règle tient en deux phrases :
 *
 *  - **sans session exigée**, on garde l'environnement de l'appelant, valeurs de
 *    remplacement comprises : les pages publiques se mesurent très bien ainsi ;
 *  - **avec session exigée**, on impose le socle LOCAL — jamais une base
 *    distante, fût-elle correctement configurée : la connexion se ferait sur des
 *    données réelles, avec un compte d'essai.
 */

export const SOCLE_ABSENT = [
  "une session est exigee (--exiger-session) mais le socle local ne repond pas.",
  "      Demarre-le :  npx supabase start",
  "                    node scripts/db-local.mjs --reinitialiser",
  "      (les ecrans /app ne se mesurent QUE sur le socle local : ouvrir une",
  "       session sur une base reelle ferait des mesures sur de vraies donnees)",
].join(String.fromCharCode(10));

/**
 * @param {object} p
 * @param {boolean} p.exigerSession    `--exiger-session` a été passé.
 * @param {Record<string,string>} p.heritees  Ce que l'appelant fournit (ou les valeurs de remplacement).
 * @param {Record<string,string>|null} p.locaux  Identifiants du socle local, `null` s'il ne répond pas.
 * @returns {Record<string,string>}
 * @throws  quand une session est exigée sans socle local — jamais de mesure muette.
 */
export function decideEnvironnementMesure({ exigerSession, heritees, locaux }) {
  if (!exigerSession) return heritees;
  if (!locaux) throw new Error(SOCLE_ABSENT);
  // Le socle écrase l'hérité, y compris une vraie base distante : c'est le
  // point du garde-fou, pas un effet de bord.
  return { ...heritees, ...locaux };
}
