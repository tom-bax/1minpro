/**
 * Les deux conventions de nommage des clés Supabase, réconciliées.
 *
 * POURQUOI. Supabase a renommé ses clés : `anon` devient **publishable**,
 * `service_role` devient **secret**. Un projet créé aujourd'hui expose les deux
 * jeux de noms, et l'intégration officielle **Vercel ↔ Supabase** pose
 * uniquement les nouveaux :
 *
 *     NEXT_PUBLIC_SUPABASE_URL ✔   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 *     SUPABASE_PUBLISHABLE_KEY     SUPABASE_SECRET_KEY
 *
 * Sans ce repli, cette intégration ne servait à rien ici : l'application ne
 * lisait que `NEXT_PUBLIC_SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY`, et
 * il fallait recopier les deux clés À LA MAIN dans Vercel. Or **une clé qu'on
 * recopie est une clé qu'on peut coller de travers** — c'est déjà arrivé ici :
 * un caractère non-Latin1 avait cassé la connexion pendant des semaines
 * (d'où `sanitize.ts`, toujours appliqué en aval).
 *
 * Accepter les deux noms fait donc d'une pierre deux coups : la connexion
 * Vercel devient un clic, sans qu'aucun secret transite par un copier-coller,
 * et le produit survit à la bascule de nommage de Supabase.
 *
 * ⚠️ LES DEUX RÉFÉRENCES DOIVENT ÊTRE ÉCRITES LITTÉRALEMENT. Next.js remplace
 * chaque occurrence textuelle de `process.env.NEXT_PUBLIC_…` par sa valeur au
 * build. Un accès calculé (`process.env[nom]`) ne serait PAS remplacé et
 * vaudrait `undefined` dans le navigateur — panne totale de la connexion, et
 * invisible côté serveur où `process.env` existe pour de vrai.
 */

/** Clé publique — celle qui part dans le bundle du navigateur, par nature. */
export function clePublique(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    undefined
  );
}

/** Clé de service — jamais exposée au navigateur. Lue au runtime, côté serveur. */
export function cleDeService(): string | undefined {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || undefined;
}

/** L'URL du projet. `SUPABASE_URL` est le nom posé par l'intégration Vercel. */
export function urlProjet(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || undefined;
}
