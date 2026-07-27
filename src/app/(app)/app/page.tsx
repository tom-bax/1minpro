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
import {
  computePrixEditStats,
  PRIX_OBSERVATION_WINDOW,
  type PrixObservationRow,
} from "@/lib/devis/prix-edit-stats";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { StatCard } from "./_components/stat-card";
import { getOnboardingStatus } from "@/lib/onboarding-server";
import { OnboardingBanner } from "@/components/app/onboarding-banner";
import { EmptyState } from "@/components/app/empty-state";
import { LoadErrorState } from "@/components/app/load-error-state";
import { PageHeader } from "@/components/app/page-header";
import { reportLoadError } from "@/lib/list-state";

const primaryActionClass =
  "bg-[var(--brand-signal)] text-white shadow-[0_10px_30px_rgba(244,122,42,0.22)] hover:bg-[#dc641c]";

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

  // L'API Supabase plafonne toute requête à 1000 lignes SANS le signaler. Sommer
  // `total_ht` sur un `.select()` non paginé afficherait donc un « CA signé »
  // silencieusement amputé dès le 1001ᵉ devis — un chiffre que l'artisan compare
  // à sa compta. On pagine, et on ordonne explicitement : sans ORDER BY, PostgREST
  // trie par `ctid` (ordre physique) et les tranches peuvent se recouvrir.
  const { rows: devisRows, error: devisError } = await fetchAllRows<DevisStatRow>((from, to) =>
    supabase
      .from("devis")
      .select("statut,total_ht,total_ttc,envoye_le,accepte_le,refuse_le")
      .eq("artisan_id", user!.id)
      .order("id", { ascending: true })
      .range(from, to)
  );

  // Sans devis lus, `stats` vaut zéro partout — indiscernable d'un compte neuf.
  // Un artisan qui a des dizaines de devis verrait « Crée ton premier devis » et
  // un CA à 0 € sur une simple coupure. On distingue les deux.
  if (devisError) reportLoadError("dashboard_devis", devisError);

  const stats = computeDevisStats(devisRows);

  // Indicateur de flywheel « TES prix » : part des lignes que l'artisan corrige vs la
  // proposition IA, ET sa TENDANCE (baisse = l'IA apprend). Skip-gracieux — sans la table
  // (migration 006 non appliquée) ou sans données, la stat s'affiche « — » sans casser la page.
  let prixEdit = computePrixEditStats([]);
  {
    // Fenêtre EXPLICITE sur les plus récentes : cette table reçoit une ligne par
    // poste de devis, elle dépasse 1000 lignes vers 150 devis. Non bornée, elle
    // renverrait un sous-ensemble arbitraire (tri interne `ctid`) et la tendance
    // affichée ne voudrait plus rien dire.
    const { data: obs, error } = await supabase
      .from("prix_observations")
      .select("edite, ecart_pct, created_at")
      .eq("artisan_id", user!.id)
      .order("created_at", { ascending: false })
      .limit(PRIX_OBSERVATION_WINDOW);
    if (!error && obs) {
      prixEdit = computePrixEditStats(obs as PrixObservationRow[]);
    }
  }

  const onboarding = await getOnboardingStatus();

  // Chargement en échec : ni redirection vers l'onboarding (un artisan installé
  // s'y retrouverait renvoyé), ni « premier devis », ni tuiles à zéro. On dit
  // simplement que l'affichage a échoué, et on propose de réessayer.
  if (devisError) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="TON ACTIVITÉ"
          title={<>Bonjour, {prenom}.</>}
          description="Les chiffres utiles pour piloter tes devis, sans détour."
        />
        <LoadErrorState quoi="ton activité" />
      </div>
    );
  }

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
        <PageHeader
          eyebrow="TON ACTIVITÉ"
          title={<>Bonjour, {prenom}.</>}
          description="Ton compagnon de chantier est prêt. Commence par ton premier devis."
        />

        <EmptyState
          icon={FileText}
          title="Crée ton premier devis"
          description="Décris simplement le chantier : 1minpro structure les postes, applique tes prix et prépare un document professionnel."
          action={(
            <Link
              href="/app/devis/nouveau"
              className={cn(buttonVariants(), primaryActionClass, "gap-2")}
            >
              <Plus className="h-4 w-4" />
              Nouveau devis
            </Link>
          )}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {onboarding ? <OnboardingBanner status={onboarding} context="dashboard" /> : null}
      <PageHeader
        eyebrow="TON ACTIVITÉ"
        title={<>Bonjour, {prenom}.</>}
        description="Les chiffres utiles pour piloter tes devis, sans détour."
        action={(
          <Link
            href="/app/devis/nouveau"
            className={cn(buttonVariants(), primaryActionClass, "gap-2")}
          >
            <Plus className="h-4 w-4" />
            Nouveau devis
          </Link>
        )}
      />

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
