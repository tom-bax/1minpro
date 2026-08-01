import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "./server";

/**
 * Client Supabase + artisan connecté, ou redirection vers la connexion.
 *
 * POURQUOI CE MODULE EXISTE — une erreur observée en production.
 *
 * Les pages du groupe `(app)` écrivaient `user!.id` en se fiant au layout, qui
 * redirige vers `/login` quand la session est absente. Mais **un layout ne
 * précède pas ses pages** : React les rend EN PARALLÈLE. Le `redirect()` du
 * layout n'empêche donc pas la page de s'exécuter, et sur une session expirée
 * `user` valait `null` : `user!.id` levait `TypeError: Cannot read properties
 * of null (reading 'id')`.
 *
 * L'artisan ne voyait pas l'écran de connexion, mais une page d'erreur — sur
 * `/app`, c'est-à-dire à l'endroit exact où il atterrit en revenant sur le
 * produit. Six occurrences, trois artisans, entre le 11 et le 28 juillet 2026.
 *
 * Chaque page vérifie donc elle-même, et le type dit que le résultat n'est
 * jamais nul : plus aucune assertion `!` n'est nécessaire pour convaincre le
 * compilateur — c'était précisément le rôle de celles qui masquaient le défaut.
 */
export async function requireUser(): Promise<{
  supabase: SupabaseClient;
  user: User;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // `redirect()` lève une exception interceptée par Next : rien ne s'exécute
  // après, d'où le type non nullable rendu à l'appelant.
  if (!user) redirect("/login");

  return { supabase, user };
}
