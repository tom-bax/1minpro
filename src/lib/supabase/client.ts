import { createBrowserClient } from "@supabase/ssr";
import { stripNonAsciiPrintable } from "./sanitize";
import { clePublique, urlProjet } from "./noms-de-cles";

export function createClient() {
  // Nettoyage défensif : un caractère non-Latin1 collé par erreur dans la
  // variable Vercel casse `fetch` (« String contains non ISO-8859-1 code
  // point ») et donc login/signup. Voir sanitize.ts. Les valeurs viennent de
  // `process.env` inliné au build (cf. noms-de-cles.ts) — le nettoyage doit
  // donc être appliqué ici, pas via getEnv().
  return createBrowserClient(
    stripNonAsciiPrintable(urlProjet()),
    stripNonAsciiPrintable(clePublique())
  );
}
