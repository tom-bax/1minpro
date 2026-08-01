import { requireUser } from "@/lib/supabase/require-user";
import { GenerateForm } from "./_components/generate-form";
import { getOnboardingStatus } from "@/lib/onboarding-server";
import { OnboardingBanner } from "@/components/app/onboarding-banner";

/**
 * Cette page héberge une Server Action qui appelle le modèle : sa durée est
 * celle de la fonction serverless, pas celle du rendu.
 *
 * Sans déclaration, la plateforme applique son défaut — largement inférieur au
 * délai de l'appel IA — et coupe la fonction AVANT que le code ait pu rendre son
 * message d'erreur soigné. L'artisan reçoit alors une page d'erreur brute de la
 * plateforme, sur le geste central du produit.
 *
 * 60 s est le plafond garanti par tous les plans Vercel ; les délais applicatifs
 * de `AI_TIMEOUT_MS` sont calés dessous pour que l'échec vienne toujours du code,
 * qui sait quoi dire, et jamais de la plateforme, qui ne sait rien dire.
 */
export const maxDuration = 60;

export default async function NouveauDevisPage() {
  const { supabase, user } = await requireUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("metier")
    .eq("id", user.id)
    .single();

  const onboarding = await getOnboardingStatus();

  return (
    <div className="space-y-4">
      {onboarding ? <OnboardingBanner status={onboarding} context="generation" /> : null}
      <GenerateForm metier={profile?.metier} />
    </div>
  );
}
