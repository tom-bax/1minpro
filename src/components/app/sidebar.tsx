"use client";

import Image from "next/image";
import Link from "next/link";
import { LogOut, Plus, Rocket } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import {
  APP_NAV_ITEMS,
  CREATE_QUOTE_ACTION,
  isAppNavItemActive,
} from "@/components/app/navigation";

export function Sidebar({ showDemarrer = false }: { showDemarrer?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="hidden h-dvh w-64 shrink-0 flex-col border-r border-white/10 bg-[#0b2034] lg:flex">
      <div className="flex h-20 items-center border-b border-white/10 px-5">
        <Link href="/app" className="inline-flex items-center gap-3" aria-label="1minpro — accueil">
          <Image src="/brand/mark.svg" alt="" width={38} height={38} className="h-[2.375rem] w-[2.375rem]" />
          <span>
            <span className="block font-heading text-xl font-extrabold tracking-[-0.035em] text-white">
              1minpro
            </span>
            <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-[#55c2c7]">
              Espace artisan
            </span>
          </span>
        </Link>
      </div>

      <div className="px-4 pt-5">
        <Link
          href={CREATE_QUOTE_ACTION.href}
          className="flex min-h-12 items-center justify-center gap-2 rounded-sm border border-[#ff9a58] bg-[#f47a2a] px-4 text-sm font-extrabold text-[#102a43] shadow-[4px_4px_0_rgba(85,194,199,0.16)] transition-colors hover:bg-[#ff8b40]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.8} />
          {CREATE_QUOTE_ACTION.label}
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-4" aria-label="Navigation principale">
        <p className="mb-3 mt-2 px-3 font-mono text-[10px] uppercase tracking-[0.18em] text-white/35">
          Piloter
        </p>
        {showDemarrer && (
          <Link
            href="/app/demarrer"
            className={cn(
              "mb-2 flex items-center gap-3 rounded-sm border px-3 py-2.5 text-sm font-semibold transition-colors",
              pathname === "/app/demarrer"
                ? "border-[#f47a2a] bg-[#f47a2a] text-[#102a43]"
                : "border-[#f47a2a]/30 bg-[#f47a2a]/10 text-[#ffad78] hover:bg-[#f47a2a]/15"
            )}
          >
            <Rocket className="h-4 w-4" />
            Bien démarrer
          </Link>
        )}
        {APP_NAV_ITEMS.map((item) => {
          const active = isAppNavItemActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-sm border-l-2 px-3 py-2.5 text-sm font-semibold transition-colors",
                active
                  ? "border-[#f47a2a] bg-white/10 text-white"
                  : "border-transparent text-white/55 hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
              )}
            >
              <span
                className={cn(
                  "grid h-8 w-8 place-items-center rounded-sm border transition-colors",
                  active ? "bg-[#f47a2a] text-[#102a43]" : "bg-white/[0.05] text-[#55c2c7]"
                )}
              >
                <item.icon className="h-4 w-4" />
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <button
          onClick={handleSignOut}
          className="flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-sm font-semibold text-white/45 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Déconnexion
        </button>
      </div>
    </aside>
  );
}
