/**
 * Récupération complète d'une table Supabase — **pure et testable**.
 *
 * POURQUOI. L'API Supabase plafonne toute requête à `max-rows` (1000 par défaut)
 * et le fait **silencieusement** : pas d'erreur, pas d'avertissement. Une page
 * qui somme des montants sur `.select()` sans pagination affiche donc un total
 * faux dès la 1001ᵉ ligne, sans que rien ne le signale.
 *
 * Pire : sans `ORDER BY` explicite, PostgREST trie par `ctid` (l'ordre physique
 * des tuples). Les 1000 lignes retournées ne sont alors ni les plus récentes ni
 * les plus anciennes — juste un sous-ensemble arbitraire, qui peut changer après
 * une mise à jour ou un VACUUM.
 *
 * Ce module ne connaît ni Supabase ni le réseau : il reçoit une fonction qui
 * ramène une tranche `[from, to]` et enchaîne les tranches jusqu'à épuisement.
 */

/** Plafond par défaut d'une requête Supabase (réglage `max-rows` du projet). */
export const SUPABASE_MAX_ROWS = 1000;

/**
 * Garde-fou : au-delà, on arrête et on signale `truncated`. Personne ne doit
 * pouvoir déclencher une boucle de requêtes sans fin depuis une page.
 */
export const DEFAULT_MAX_PAGES = 40;

/**
 * `PromiseLike` et non `Promise` : un builder Supabase est *thenable* mais n'est
 * pas une vraie `Promise` (pas de `catch`/`finally`). On peut donc le passer
 * directement, sans `await` ni wrapper artificiel côté appelant.
 */
export type PageFetcher<T> = (
  from: number,
  to: number
) => PromiseLike<{ data: T[] | null; error: unknown }>;

export type FetchAllResult<T> = {
  rows: T[];
  /** Vrai si le garde-fou de pages a coupé avant d'avoir tout lu. */
  truncated: boolean;
  /** Première erreur rencontrée (les lignes déjà lues sont conservées). */
  error: unknown;
};

/**
 * Enchaîne les tranches jusqu'à ce que la source soit épuisée.
 *
 * @param fetchPage  ramène les lignes de l'intervalle inclusif `[from, to]`
 * @param pageSize   taille de tranche (défaut : le plafond Supabase)
 * @param maxPages   nombre maximum de tranches avant de rendre la main
 */
export async function fetchAllRows<T>(
  fetchPage: PageFetcher<T>,
  { pageSize = SUPABASE_MAX_ROWS, maxPages = DEFAULT_MAX_PAGES }: {
    pageSize?: number;
    maxPages?: number;
  } = {}
): Promise<FetchAllResult<T>> {
  const rows: T[] = [];

  for (let page = 0; page < maxPages; page++) {
    const from = page * pageSize;
    const { data, error } = await fetchPage(from, from + pageSize - 1);

    // Une erreur en cours de route ne doit pas faire passer un total partiel
    // pour un total complet : on remonte l'erreur avec ce qu'on a déjà.
    if (error) return { rows, truncated: true, error };
    if (!data || data.length === 0) return { rows, truncated: false, error: null };

    rows.push(...data);

    // Tranche incomplète = dernière tranche.
    if (data.length < pageSize) return { rows, truncated: false, error: null };
  }

  return { rows, truncated: true, error: null };
}
