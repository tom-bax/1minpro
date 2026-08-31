"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CREATE_QUOTE_ACTION,
  MOBILE_NAV_ITEMS,
  isAppNavItemActive,
} from "@/components/app/navigation";

export function MobileNavigation() {
  const pathname = usePathname();

  return (
    <>
      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-0 bottom-0 z-40 grid h-[4.5rem] grid-cols-5 border-t-2 border-[#8eafb0]/35 bg-[#172b3d] px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {MOBILE_NAV_ITEMS.map((item) => {
          const active = isAppNavItemActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-1 border-t-2 px-1 text-[10px] font-semibold transition-colors",
                // Le trait garde le signal de marque ; le LIBELLE prend sa variante
                // lisible. #b9562f sur le fond sombre donne 3,05:1 — conforme pour du
                // grand texte, pas pour ce libelle de 11 px. Cette barre est presente
                // sur chaque ecran de l'app : le defaut y etait donc partout.
                active
                  ? "border-[#b9562f] text-[var(--brand-signal-texte)]"
                  : "border-transparent text-white/55 hover:text-white"
              )}
            >
              <item.icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
              <span className="truncate">{item.mobileLabel}</span>
            </Link>
          );
        })}
      </nav>

      <Link
        href={CREATE_QUOTE_ACTION.href}
        aria-label={CREATE_QUOTE_ACTION.label}
        className="fixed bottom-[5.35rem] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-sm border-2 border-[#172b3d] bg-[#b9562f] text-white shadow-[5px_5px_0_rgba(142,175,176,0.25)] transition-colors hover:bg-[#a54827] lg:hidden"
      >
        <Plus className="h-6 w-6" strokeWidth={2.7} />
      </Link>
    </>
  );
}
