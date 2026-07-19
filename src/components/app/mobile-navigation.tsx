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
        className="fixed inset-x-0 bottom-0 z-40 grid h-[4.5rem] grid-cols-5 border-t-2 border-[#55c2c7]/35 bg-[#102a43] px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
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
                active ? "border-[#f47a2a] text-[#f47a2a]" : "border-transparent text-white/55 hover:text-white"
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
        className="fixed bottom-[5.35rem] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-sm border-2 border-[#102a43] bg-[#f47a2a] text-[#102a43] shadow-[5px_5px_0_rgba(85,194,199,0.25)] transition-colors hover:bg-[#ff8b40] lg:hidden"
      >
        <Plus className="h-6 w-6" strokeWidth={2.7} />
      </Link>
    </>
  );
}
