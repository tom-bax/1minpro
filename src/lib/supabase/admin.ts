import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getEnv } from "@/lib/env";

/**
 * Client Supabase « admin » utilisant la clé service_role.
 *
 * ⚠️ NE JAMAIS exposer côté client — contourne entièrement la RLS.
 *
 * Usage exclusif : opérations publiques par `share_token` (consultation et
 * réponse d'un devis partagé) où il n'existe pas de session authentifiée.
 * La sécurité est assurée applicativement par la validation stricte du token
 * et de son expiration, jamais par la RLS dans ce contexte.
 */
export function createAdminClient() {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: serviceKey } = getEnv();

  // service_role est optionnel dans le schéma (skip gracieux ailleurs) : ici il
  // est indispensable → erreur explicite si absent.
  if (!serviceKey) {
    throw new Error(
      "Supabase admin non configuré — SUPABASE_SERVICE_ROLE_KEY manquant."
    );
  }

  return createSupabaseClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
