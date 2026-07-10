import { Sidebar } from "@/components/app/sidebar";
import { UserMenu } from "@/components/app/user-menu";
import { createClient } from "@/lib/supabase/server";
import { getOnboardingStatus } from "@/lib/onboarding-server";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("raison_sociale, email_pro")
    .eq("id", user!.id)
    .single();

  const displayName =
    profile?.raison_sociale || profile?.email_pro || user?.email || "Artisan";
  const email = profile?.email_pro || user?.email || "";

  const onboarding = await getOnboardingStatus();

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar showDemarrer={onboarding ? !onboarding.isComplete : false} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 items-center justify-end border-b border-border bg-card px-4">
          <UserMenu displayName={displayName} email={email} />
        </header>
        <main className="flex-1 overflow-auto bg-card p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
