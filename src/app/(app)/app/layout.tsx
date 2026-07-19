import Image from "next/image";
import Link from "next/link";
import { Sidebar } from "@/components/app/sidebar";
import { MobileNavigation } from "@/components/app/mobile-navigation";
import { UserMenu } from "@/components/app/user-menu";
import { createClient } from "@/lib/supabase/server";
import { getOnboardingStatus } from "@/lib/onboarding-server";
import "./app-theme.css";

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
    <div className="product-app flex min-h-dvh">
      <Sidebar showDemarrer={onboarding ? !onboarding.isComplete : false} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/10 bg-[#102a43]/95 px-4 backdrop-blur-xl sm:px-6 lg:justify-end">
          <Link href="/app" className="inline-flex items-center gap-2 lg:hidden" aria-label="1minpro — accueil">
            <Image src="/brand/mark.svg" alt="" width={30} height={30} className="h-[1.875rem] w-[1.875rem]" />
            <span className="font-heading text-lg font-extrabold tracking-[-0.035em] text-white">1minpro</span>
          </Link>
          <UserMenu displayName={displayName} email={email} />
        </header>
        <main className="product-main min-w-0 flex-1 pb-28 lg:pb-0">
          <div className="mx-auto w-full max-w-[1440px] p-4 sm:p-6 lg:p-8">{children}</div>
        </main>
      </div>
      <MobileNavigation />
    </div>
  );
}
