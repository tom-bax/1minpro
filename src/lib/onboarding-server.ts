import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  computeOnboardingStatus,
  readCounters,
  type OnboardingStatus,
} from "@/lib/onboarding";
import { reportLoadError } from "@/lib/list-state";
import { decideProfil } from "@/lib/profil/lecture";

/**
 * Charge le statut d'onboarding de l'artisan courant (taux horaire + catalogue actif
 * + nombre de devis). Requêtes count légères (`head`).
 *
 * Rend `null` quand le statut est **indéterminable** — non authentifié, ou
 * compteurs illisibles. Les appelants traitent `null` comme « on ne sait pas » :
 * ni bannière d'onboarding, ni redirection. Jamais comme « rien de fait ».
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

  const [profilRead, prestations, devis] = await Promise.all([
    supabase.from("profiles").select("taux_horaire, siret").eq("id", user.id).maybeSingle(),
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

  // Le profil suit la même règle que les compteurs, et y échappait : illisible,
  // ses champs devenaient `null` et l'onboarding rouvrait des étapes DÉJÀ
  // faites — jusqu'à renvoyer sur l'écran de mise en route un artisan qui
  // travaille depuis des semaines.
  if (decideProfil(profilRead) === "refus") {
    reportLoadError("onboarding_profil", profilRead.error);
    return null;
  }
  const profile = profilRead.data;

  // `null` est déjà la valeur « statut indisponible » que tous les appelants
  // savent traiter (ni bannière, ni redirection) : on la rend ici aussi plutôt
  // que d'inventer des zéros.
  const compteurs = readCounters(prestations, devis);
  if (!compteurs) {
    reportLoadError(
      "onboarding_status",
      prestations.error ?? devis.error ?? new Error("compteurs indisponibles")
    );
    return null;
  }

  return computeOnboardingStatus({
    tauxHoraire: profile?.taux_horaire ?? null,
    siret: profile?.siret ?? null,
    ...compteurs,
  });
});
