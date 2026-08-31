import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Tuile de statistique du tableau de bord artisan.
 * `accent` met la tuile en avant (indicateur produit clé, ex. calibrage « TES prix »).
 */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = false,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  accent?: boolean;
}) {
  return (
    <article
      className={cn(
        "product-panel relative overflow-hidden rounded-sm border p-5",
        accent
          ? "border-[var(--brand-signal)]/45 bg-[var(--brand-signal)]/[0.06]"
          : "border-white/10",
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 left-0 w-1",
          accent ? "bg-[var(--brand-signal)]" : "bg-[var(--brand-action-bright)]",
        )}
      />
      <div className="flex items-center gap-2 pl-1 text-muted-foreground">
        <Icon className={cn("h-4 w-4", accent && "text-[var(--brand-signal-texte)]")} />
        <span className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em]">{label}</span>
      </div>
      <p className="mt-5 font-display text-3xl font-extrabold tracking-tight text-foreground tabular-nums">
        {value}
      </p>
      {hint ? <p className="mt-2 text-xs leading-5 text-muted-foreground">{hint}</p> : null}
    </article>
  );
}
