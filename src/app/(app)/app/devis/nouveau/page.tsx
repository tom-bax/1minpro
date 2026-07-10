import { createClient } from "@/lib/supabase/server";
import { GenerateForm } from "./_components/generate-form";
import { getOnboardingStatus } from "@/lib/onboarding-server";
import { OnboardingBanner } from "@/components/app/onboarding-banner";

export default async function NouveauDevisPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("metier")
    .eq("id", user!.id)
    .single();

  const onboarding = await getOnboardingStatus();

  return (
    <div className="space-y-4">
      {onboarding ? <OnboardingBanner status={onboarding} context="generation" /> : null}
      <GenerateForm metier={profile?.metier} />
    </div>
  );
}
