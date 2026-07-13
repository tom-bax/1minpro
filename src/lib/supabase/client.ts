import { createBrowserClient } from "@supabase/ssr";
import { stripNonAsciiPrintable } from "./sanitize";

export function createClient() {
  // Nettoyage défensif : un caractère non-Latin1 collé par erreur dans la
  // variable Vercel casse `fetch` (« String contains non ISO-8859-1 code
  // point ») et donc login/signup. Voir sanitize.ts. Ici on lit `process.env`
  // directement (valeur inlinée dans le bundle navigateur au build) — le
  // nettoyage doit donc être appliqué à cet endroit précis, pas via getEnv().
  return createBrowserClient(
    stripNonAsciiPrintable(process.env.NEXT_PUBLIC_SUPABASE_URL),
    stripNonAsciiPrintable(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}
