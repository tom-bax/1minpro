/**
 * Nettoyage défensif des valeurs Supabase injectées dans des en-têtes HTTP.
 *
 * Contexte (incident prod 2026-07) : une variable `NEXT_PUBLIC_SUPABASE_*`
 * collée dans Vercel contenait un caractère non-Latin1 invisible (espace
 * insécable, guillemet courbe, saut de ligne, caractère de largeur nulle…).
 * Cette valeur part dans les en-têtes `apikey` / `Authorization` du client
 * Supabase → `fetch()` refuse de construire la requête :
 *   « String contains non ISO-8859-1 code point »
 * → login ET signup cassés silencieusement.
 *
 * Or une URL Supabase et une clé anon (JWT `A-Za-z0-9._-`) sont composées
 * **exclusivement d'ASCII imprimable** (0x21–0x7E). Tout caractère hors de
 * cette plage est donc, par construction, un parasite — jamais un caractère
 * légitime. On peut le retirer sans risque de corrompre une valeur valide :
 * si la clé était propre, la fonction est l'identité ; si elle était polluée
 * par des espaces/invisibles, on récupère la clé correcte.
 *
 * @param value valeur brute issue de l'environnement (peut être `undefined`)
 * @returns valeur ne contenant que de l'ASCII imprimable, sûre pour un en-tête
 */
export function stripNonAsciiPrintable(value: string | undefined): string {
  if (!value) return "";
  // Retire tout ce qui n'est pas dans la plage ASCII imprimable 0x21–0x7E.
  // Cela couvre : espace normal (0x20), espace insécable (0xA0), sauts de
  // ligne/tabulations, guillemets courbes, caractères de largeur nulle, et
  // tout code point > 255 (la cause exacte de l'erreur ISO-8859-1).
  return value.replace(/[^\x21-\x7E]/g, "");
}
