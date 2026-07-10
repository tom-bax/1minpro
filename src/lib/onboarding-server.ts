import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { computeOnboardingStatus, type OnboardingStatus } from "@/lib/onboarding";

/**
 * Charge le statut d'onboarding de l'artisan courant (taux horaire + catalogue actif
 * + nombre de devis). `null` si non authentifié. Requêtes count légères (`head`).
 *
 * `nbPrestations` compte les prestations **actives** pour coller à la condition qui
 * active le prompt calibré dans `generate.ts` (catalogue actif non vide).
 *
 * Enveloppé dans `cache()` (React) : le layout **et** la page de la même requête
 * l'appellent → une seule exécution (les requêtes ne sont pas dupliquées par rendu).
 */
export const getOnboardingStatus = cache(async (): Promise<OnboardingStatus | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { count: nbPrestations }, { count: nbDevis }] =
    await Promise.all([
      supabase.from("profiles").select("taux_horaire").eq("id", user.id).single(),
      supabase
        .from("prestations_catalogue")
        .select("*", { count: "exact", head: true })
        .eq("artisan_id", user.id)
        .eq("actif", true),
      supabase
        .from("devis")
        .select("*", { count: "exact", head: true })
        .eq("artisan_id", user.id),
    ]);

  return computeOnboardingStatus({
    tauxHoraire: profile?.taux_horaire ?? null,
    nbPrestations: nbPrestations ?? 0,
    nbDevis: nbDevis ?? 0,
  });
});
