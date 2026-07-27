/**
 * Garde-fou de coût de la démo publique, par adresse IP.
 *
 * `/demo` est **public** (aucune authentification) et déclenche un appel
 * Anthropic avec vision. Le compteur existant est un **cookie** : suffisant
 * contre un usage normal, trivial à contourner (navigation privée, cookies
 * effacés, script). Sur un endpoint public, cela laisse le budget IA exposé.
 *
 * Cette couche ajoute une limite **par IP et par fenêtre glissante**, en mémoire
 * du processus — donc :
 *   - ✅ aucune infrastructure, aucun secret, aucune migration ;
 *   - ⚠️ portée à l'instance : sur plusieurs instances serverless, la limite
 *     effective est un multiple. C'est une **défense en profondeur** derrière le
 *     cookie, pas un rate-limiter distribué (voir docs/PRET-A-VENDRE.md).
 *
 * Le repli déterministe (sans clé API) reste toujours servi : un visiteur
 * bloqué par cette limite obtient un devis d'exemple, jamais une page cassée.
 */

/** Générations IA autorisées par IP sur la fenêtre. */
export const DEMO_IP_LIMIT = 12;

/** Durée de la fenêtre glissante, en millisecondes (1 heure). */
export const DEMO_IP_WINDOW_MS = 60 * 60 * 1000;

/** Nombre max d'IP suivies — borne la mémoire même sous trafic soutenu. */
const MAX_TRACKED_IPS = 5_000;

/** Horodatages des appels récents, par IP. */
const hits = new Map<string, number[]>();

/**
 * Enregistre une tentative et indique si elle est autorisée.
 *
 * @param ip  identifiant d'appelant (IP) ; une valeur vide est traitée comme
 *            un appelant unique « inconnu » — on préfère limiter que laisser passer
 * @param now horodatage courant (injectable pour les tests)
 */
export function consumeDemoIpQuota(
  ip: string | null | undefined,
  now: number = Date.now()
): { allowed: boolean; remaining: number } {
  const key = (ip ?? "").trim() || "inconnu";
  const windowStart = now - DEMO_IP_WINDOW_MS;

  // Purge paresseuse : on ne garde que les appels encore dans la fenêtre.
  const recent = (hits.get(key) ?? []).filter((t) => t > windowStart);

  if (recent.length >= DEMO_IP_LIMIT) {
    hits.set(key, recent);
    return { allowed: false, remaining: 0 };
  }

  recent.push(now);
  hits.set(key, recent);

  // Éviction grossière si la table enfle (protection mémoire).
  if (hits.size > MAX_TRACKED_IPS) {
    for (const [k, times] of hits) {
      if (times.every((t) => t <= windowStart)) hits.delete(k);
      if (hits.size <= MAX_TRACKED_IPS) break;
    }
  }

  return { allowed: true, remaining: DEMO_IP_LIMIT - recent.length };
}

/** Réinitialise le compteur — usage tests uniquement. */
export function __resetDemoIpQuota(): void {
  hits.clear();
}
