import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  action?: ReactNode;
};

/** État vide orienté action : une explication courte, puis le bon prochain geste. */
export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <section className="product-panel relative overflow-hidden rounded-2xl border border-dashed border-white/20 px-5 py-12 text-center sm:px-10 sm:py-16">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[var(--brand-signal)]" />
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--brand-signal)]/35 bg-[var(--brand-signal)]/10 text-[var(--brand-signal)] shadow-[0_16px_40px_rgba(244,122,42,0.12)]">
        <Icon className="h-6 w-6" strokeWidth={2.2} />
      </div>
      <h2 className="font-display text-xl font-bold tracking-tight text-foreground">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </section>
  );
}
