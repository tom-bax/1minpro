import { createClient as createSupabaseClient } from "@supabase/supabase-js";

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
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Supabase admin non configuré — NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY manquant."
    );
  }

  return createSupabaseClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
