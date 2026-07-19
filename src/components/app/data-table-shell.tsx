import type { ReactNode } from "react";

type DataTableShellProps = {
  label: string;
  children: ReactNode;
};

/** Conteneur de données tactile et défilable sans casser la page sur mobile. */
export function DataTableShell({ label, children }: DataTableShellProps) {
  return (
    <section
      role="region"
      aria-label={label}
      tabIndex={0}
      className="product-panel overflow-x-auto rounded-2xl border border-white/10 outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-action-bright)]"
    >
      {children}
    </section>
  );
}
