import { requireUser } from "@/lib/supabase/require-user";
import {
  planLabel,
  isActive,
  FREE_DEVIS_PER_MONTH,
  FREE_MODIFS_PER_DEVIS,
  canCreateDevis,
  currentMonthStartIso,
} from "@/lib/billing/subscription";
import { isBillingConfigured } from "@/lib/billing/stripe";
import { formatProAmount, formatProPeriod } from "@/lib/billing/plan";
import { UpgradeButton, ManageButton } from "./_components/billing-actions";
import { CheckCircle2, Sparkles, Clock } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { LoadErrorState } from "@/components/app/load-error-state";
import { reportLoadError } from "@/lib/list-state";
import { decideProfil } from "@/lib/profil/lecture";

const PRO_FEATURES = [
  "Devis illimités générés par l'IA",
  "Envoi & signature en ligne illimités",
  "Export PDF conforme",
  "Chatbot de modification IA",
  "Support prioritaire",
];

export default async function AbonnementPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const { checkout } = await searchParams;
  const { supabase, user } = await requireUser();

  // Compteur MENSUEL (aligné sur l'offre gratuite : 3 devis / mois calendaire).
  const now = new Date();
  const monthStartIso = currentMonthStartIso(now);

  const [profilRead, { count, error: countError }] = await Promise.all([
    // `maybeSingle()` : distinguer « pas encore de profil » de « base injoignable ».
    supabase.from("profiles").select("abonnement_status, subscription_period_end").eq("id", user.id).maybeSingle(),
    supabase.from("devis").select("*", { count: "exact", head: true }).eq("artisan_id", user.id).gte("created_at", monthStartIso),
  ]);

  // Sur cette page précisément, `?? "trial"` et `?? 0` disaient à un abonné Pro
  // qu'il est sur l'offre gratuite, avec un compteur à zéro : on annonce à un
  // client PAYANT qu'il ne l'est pas. Mieux vaut ne rien affirmer.
  if (decideProfil(profilRead) === "refus" || countError || count === null) {
    reportLoadError("abonnement", profilRead.error ?? countError ?? new Error("compteur indisponible"));
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          eyebrow="TON PLAN"
          title="Abonnement"
          description="Ton niveau d’accès, tes limites et ta facturation en un coup d’œil."
        />
        <LoadErrorState quoi="ton abonnement" />
      </div>
    );
  }

  const profile = profilRead.data;
  const status = profile?.abonnement_status ?? "trial";
  const active = isActive(status);
  const devisCount = count;
  const gate = canCreateDevis(status, devisCount);
  const periodEnd = profile?.subscription_period_end
    ? new Date(profile.subscription_period_end).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="TON PLAN"
        title="Abonnement"
        description="Ton niveau d’accès, tes limites et ta facturation en un coup d’œil."
      />

      {checkout === "success" && (
        <div className="flex items-center gap-2 rounded-sm border border-[var(--brand-action-bright)]/35 bg-[var(--brand-action-bright)]/10 px-4 py-3 text-sm text-foreground">
          <CheckCircle2 className="h-5 w-5" />
          Paiement confirmé — bienvenue sur le plan Pro ! (l’activation peut prendre quelques secondes)
        </div>
      )}
      {checkout === "cancel" && (
        <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          Paiement annulé — aucun montant n’a été débité.
        </div>
      )}

      {/* Plan courant */}
      <div className="product-panel rounded-sm border border-white/10 p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Plan actuel</p>
            <p className="mt-1 text-xl font-bold text-foreground">{planLabel(status)}</p>
            {active && periodEnd && (
              <p className="mt-1 text-sm text-muted-foreground">Renouvellement le {periodEnd}</p>
            )}
          </div>
          {active ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-action-bright)]/25 bg-[var(--brand-action-bright)]/10 px-3 py-1 text-xs font-semibold text-[var(--brand-action-bright-texte)]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Actif
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-muted-foreground">
              <Clock className="h-3.5 w-3.5" /> Gratuit
            </span>
          )}
        </div>

        {!active && (
          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-muted-foreground">
            {gate.allowed ? (
              <>Il te reste <strong className="text-foreground">{gate.remaining}</strong> devis ce mois-ci ({devisCount}/{FREE_DEVIS_PER_MONTH} utilisés) · {FREE_MODIFS_PER_DEVIS} modifications IA par devis.</>
            ) : (
              <>Tu as atteint la limite gratuite ({FREE_DEVIS_PER_MONTH} devis / mois). Passe au plan Pro pour des devis illimités.</>
            )}
          </div>
        )}

        <div className="mt-5">
          {active ? <ManageButton /> : <UpgradeButton disabled={!isBillingConfigured()} />}
        </div>

        {!isBillingConfigured() && !active && (
          <p className="mt-3 text-xs text-[var(--brand-signal-texte)]">
            Le paiement n’est pas encore disponible sur cet environnement.
          </p>
        )}
      </div>

      {/* Détail du plan Pro */}
      {!active && (
        <div className="rounded-sm border border-[var(--brand-signal)]/45 bg-[var(--brand-signal)]/[0.06] p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[var(--brand-signal-texte)]" />
            <h2 className="text-base font-semibold text-foreground">Plan Pro</h2>
          </div>
          {/* Le montant doit être visible AVANT le clic : l'artisan ne doit pas
              découvrir le prix sur la page de paiement Stripe. */}
          <p className="mt-3 flex items-baseline gap-1.5">
            <span className="font-heading text-3xl font-extrabold tabular-nums text-foreground">
              {formatProAmount()}
            </span>
            <span className="text-sm text-muted-foreground">{formatProPeriod()}</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Sans engagement — résiliable à tout moment.
          </p>
          <ul className="mt-4 space-y-2">
            {PRO_FEATURES.map((f) => (
              <li key={f} className="flex items-center gap-2 text-sm text-foreground">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--brand-action-bright)]" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
