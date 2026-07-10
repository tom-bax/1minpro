import { createClient } from "@/lib/supabase/server";
import { planLabel, isActive, FREE_DEVIS_PER_MONTH, FREE_MODIFS_PER_DEVIS, canCreateDevis } from "@/lib/billing/subscription";
import { isBillingConfigured } from "@/lib/billing/stripe";
import { UpgradeButton, ManageButton } from "./_components/billing-actions";
import { CheckCircle2, Sparkles, Clock } from "lucide-react";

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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Compteur MENSUEL (aligné sur l'offre gratuite : 3 devis / mois calendaire).
  const now = new Date();
  const monthStartIso = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

  const [{ data: profile }, { count }] = await Promise.all([
    supabase.from("profiles").select("abonnement_status, subscription_period_end").eq("id", user!.id).single(),
    supabase.from("devis").select("*", { count: "exact", head: true }).eq("artisan_id", user!.id).gte("created_at", monthStartIso),
  ]);

  const status = profile?.abonnement_status ?? "trial";
  const active = isActive(status);
  const devisCount = count ?? 0;
  const gate = canCreateDevis(status, devisCount);
  const periodEnd = profile?.subscription_period_end
    ? new Date(profile.subscription_period_end).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Abonnement</h1>
        <p className="mt-1 text-sm text-muted-foreground">Gère ton plan et ta facturation.</p>
      </div>

      {checkout === "success" && (
        <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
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
      <div className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Plan actuel</p>
            <p className="mt-1 text-xl font-bold text-foreground">{planLabel(status)}</p>
            {active && periodEnd && (
              <p className="mt-1 text-sm text-muted-foreground">Renouvellement le {periodEnd}</p>
            )}
          </div>
          {active ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Actif
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-muted-foreground">
              <Clock className="h-3.5 w-3.5" /> Gratuit
            </span>
          )}
        </div>

        {!active && (
          <div className="mt-4 rounded-lg bg-card px-4 py-3 text-sm text-muted-foreground">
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
          <p className="mt-3 text-xs text-amber-600">
            ⚠️ Le paiement Stripe n’est pas encore configuré (clés manquantes en production).
          </p>
        )}
      </div>

      {/* Détail du plan Pro */}
      {!active && (
        <div className="rounded-2xl border border-primary bg-primary/10 p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <h2 className="text-base font-semibold text-foreground">Plan Pro</h2>
          </div>
          <ul className="mt-4 space-y-2">
            {PRO_FEATURES.map((f) => (
              <li key={f} className="flex items-center gap-2 text-sm text-foreground">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
