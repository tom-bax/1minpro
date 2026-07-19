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
        className="fixed inset-x-0 bottom-0 z-40 grid h-[4.5rem] grid-cols-5 border-t border-white/10 bg-[#102a43]/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        {MOBILE_NAV_ITEMS.map((item) => {
          const active = isAppNavItemActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold transition-colors",
                active ? "text-[#f47a2a]" : "text-white/55 hover:text-white"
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
        className="fixed bottom-[5.35rem] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f47a2a] text-[#102a43] shadow-[0_14px_32px_-12px_rgba(244,122,42,0.85)] transition-transform hover:-translate-y-0.5 lg:hidden"
      >
        <Plus className="h-6 w-6" strokeWidth={2.7} />
      </Link>
    </>
  );
}
