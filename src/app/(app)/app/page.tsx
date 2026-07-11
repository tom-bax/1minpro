import Link from "next/link";
import { redirect } from "next/navigation";
import {
  FileText,
  Plus,
  BadgeEuro,
  CheckCircle2,
  ShoppingCart,
  Clock,
  Sparkles,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { computeDevisStats, type DevisStatRow } from "@/lib/devis/stats";
import { computePrixEditStats, type PrixObservationRow } from "@/lib/devis/prix-edit-stats";
import { StatCard } from "./_components/stat-card";
import { getOnboardingStatus } from "@/lib/onboarding-server";
import { OnboardingBanner } from "@/components/app/onboarding-banner";

const eur = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const pct = (x: number) => `${Math.round(x * 100)} %`;
function formatDelai(jours: number): string {
  if (jours < 1) return `${Math.max(1, Math.round(jours * 24))} h`;
  return `${jours.toFixed(1).replace(".", ",")} j`;
}
const plur = (n: number) => (n > 1 ? "s" : "");

/** Libellé de la tuile « Prix corrigés » : porte la TENDANCE (le vrai signal flywheel). */
function prixEditHintText(s: ReturnType<typeof computePrixEditStats>): string {
  if (s.editRatePct === null)
    return "Collecte en cours — l'indicateur s'affiche dès tes premiers devis.";
  if (s.trend === "improving")
    return `↓ ${s.recentRatePct} % récemment vs ${s.earlierRatePct} % au début — l'IA apprend tes prix.`;
  if (s.trend === "worsening")
    return `↑ en hausse (${s.recentRatePct} % vs ${s.earlierRatePct} %) — à surveiller.`;
  return "Part des lignes que tu ajustes ; plus ça baisse, plus l'IA connaît tes prix.";
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("raison_sociale")
    .eq("id", user!.id)
    .single();

  const prenom = profile?.raison_sociale?.split(" ")[0] || "artisan";

  const { data: devisRows } = await supabase
    .from("devis")
    .select("statut,total_ht,total_ttc,envoye_le,accepte_le,refuse_le")
    .eq("artisan_id", user!.id);

  const stats = computeDevisStats((devisRows ?? []) as DevisStatRow[]);

  // Indicateur de flywheel « TES prix » : part des lignes que l'artisan corrige vs la
  // proposition IA, ET sa TENDANCE (baisse = l'IA apprend). Skip-gracieux — sans la table
  // (migration 006 non appliquée) ou sans données, la stat s'affiche « — » sans casser la page.
  let prixEdit = computePrixEditStats([]);
  {
    const { data: obs, error } = await supabase
      .from("prix_observations")
      .select("edite, ecart_pct, created_at")
      .eq("artisan_id", user!.id);
    if (!error && obs) {
      prixEdit = computePrixEditStats(obs as PrixObservationRow[]);
    }
  }

  const onboarding = await getOnboardingStatus();

  // First-run : un compte totalement vierge (aucun taux, aucun catalogue, aucun
  // devis) est routé directement vers l'onboarding, pour ne jamais démarrer sur
  // un dashboard vide ni générer un premier devis avec des prix génériques.
  // Dès qu'une étape est faite, l'artisan retrouve son dashboard (+ nudge).
  if (onboarding && onboarding.doneCount === 0) {
    redirect("/app/demarrer");
  }

  // Aucun devis encore : garder un accueil engageant plutôt que des zéros.
  if (stats.nbDevis === 0) {
    return (
      <div className="space-y-6">
        {onboarding ? <OnboardingBanner status={onboarding} context="dashboard" /> : null}
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Bienvenue, {prenom} 👋
          </h1>
          <p className="mt-1 text-muted-foreground">
            Tu n&apos;as pas encore de devis. Crée-en un en 1 minute.
          </p>
        </div>

        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <FileText className="h-6 w-6 text-primary" />
          </div>
          <h2 className="text-lg font-semibold text-foreground">
            Crée ton premier devis
          </h2>
          <p className="mt-2 text-sm text-muted-foreground max-w-sm mx-auto">
            Décris ton chantier et l&apos;IA génère un devis professionnel en moins
            d&apos;une minute.
          </p>
          <Link
            href="/app/devis/nouveau"
            className={cn(buttonVariants(), "mt-6 gap-2")}
          >
            <Plus className="h-4 w-4" />
            Nouveau devis
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {onboarding ? <OnboardingBanner status={onboarding} context="dashboard" /> : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Bienvenue, {prenom} 👋
          </h1>
          <p className="mt-1 text-muted-foreground">Voici où en est ton activité.</p>
        </div>
        <Link
          href="/app/devis/nouveau"
          className={cn(buttonVariants(), "gap-2")}
        >
          <Plus className="h-4 w-4" />
          Nouveau devis
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={BadgeEuro}
          label="CA signé"
          value={eur.format(stats.caSigneHt)}
          hint={`${stats.nbAcceptes} devis accepté${plur(stats.nbAcceptes)} · HT`}
        />
        <StatCard
          icon={CheckCircle2}
          label="Taux d'acceptation"
          value={stats.tauxAcceptation === null ? "—" : pct(stats.tauxAcceptation)}
          hint={
            stats.tauxAcceptation === null
              ? "Aucun devis envoyé"
              : `sur ${stats.nbEnvoyes} envoyé${plur(stats.nbEnvoyes)}`
          }
        />
        <StatCard
          icon={ShoppingCart}
          label="Panier moyen"
          value={stats.panierMoyenHt === null ? "—" : eur.format(stats.panierMoyenHt)}
          hint="par devis accepté · HT"
        />
        <StatCard
          icon={Clock}
          label="Délai de réponse"
          value={
            stats.delaiReponseMoyenJours === null
              ? "—"
              : formatDelai(stats.delaiReponseMoyenJours)
          }
          hint="de l'envoi à la décision"
        />
      </div>

      <StatCard
        accent
        icon={Sparkles}
        label="Prix corrigés vs l'IA"
        value={prixEdit.editRatePct === null ? "—" : `${prixEdit.editRatePct} %`}
        hint={prixEditHintText(prixEdit)}
      />
    </div>
  );
}
