import { createClient } from "@/lib/supabase/server";
import { planLabel, isActive, TRIAL_DEVIS_LIMIT, canCreateDevis } from "@/lib/billing/subscription";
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

  const [{ data: profile }, { count }] = await Promise.all([
    supabase.from("profiles").select("abonnement_status, subscription_period_end").eq("id", user!.id).single(),
    supabase.from("devis").select("*", { count: "exact", head: true }).eq("artisan_id", user!.id),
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
        <h1 className="text-2xl font-bold text-slate-900">Abonnement</h1>
        <p className="mt-1 text-sm text-slate-500">Gère ton plan et ta facturation.</p>
      </div>

      {checkout === "success" && (
        <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="h-5 w-5" />
          Paiement confirmé — bienvenue sur le plan Pro ! (l’activation peut prendre quelques secondes)
        </div>
      )}
      {checkout === "cancel" && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Paiement annulé — aucun montant n’a été débité.
        </div>
      )}

      {/* Plan courant */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Plan actuel</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{planLabel(status)}</p>
            {active && periodEnd && (
              <p className="mt-1 text-sm text-slate-500">Renouvellement le {periodEnd}</p>
            )}
          </div>
          {active ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Actif
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              <Clock className="h-3.5 w-3.5" /> Gratuit
            </span>
          )}
        </div>

        {!active && (
          <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
            {gate.allowed ? (
              <>Il te reste <strong className="text-slate-900">{gate.remaining}</strong> devis sur ton essai gratuit ({devisCount}/{TRIAL_DEVIS_LIMIT} utilisés).</>
            ) : (
              <>Tu as atteint la limite de l’essai gratuit ({TRIAL_DEVIS_LIMIT} devis). Passe au plan Pro pour continuer.</>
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
        <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">Plan Pro</h2>
          </div>
          <ul className="mt-4 space-y-2">
            {PRO_FEATURES.map((f) => (
              <li key={f} className="flex items-center gap-2 text-sm text-slate-700">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
