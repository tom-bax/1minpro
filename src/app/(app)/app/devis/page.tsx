import Link from "next/link";
import { requireUser } from "@/lib/supabase/require-user";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Plus, FileText } from "lucide-react";
import { DataTableShell } from "@/components/app/data-table-shell";
import { EmptyState } from "@/components/app/empty-state";
import { LoadErrorState } from "@/components/app/load-error-state";
import { PageHeader } from "@/components/app/page-header";
import { reportLoadError } from "@/lib/list-state";
import { resumerListe } from "@/lib/liste-totaux";
import { lirePage, paginer } from "@/lib/pagination";
import { PaginationListe } from "@/components/app/pagination-liste";

const primaryActionClass =
  "bg-[var(--brand-signal)] text-white shadow-[0_10px_30px_rgba(244,122,42,0.22)] hover:bg-[#dc641c]";

const STATUT_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  brouillon: { label: "Brouillon", variant: "secondary" },
  envoyé: { label: "Envoyé", variant: "default" },
  signé: { label: "Signé", variant: "default" },
  refusé: { label: "Refusé", variant: "destructive" },
};

export default async function DevisPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const pageDemandee = lirePage((await searchParams).page);
  const { supabase, user } = await requireUser();

  // Le TOTAL vient d'un comptage exact fait par Postgres : le plafond de 1000
  // lignes de PostgREST porte sur les lignes rendues, jamais sur `count`.
  // Auparavant le total affiché était la LONGUEUR de la liste ramenée — donc
  // plafonné à 1000 sans le dire, et faux dès la 1001ᵉ ligne.
  //
  // Le comptage précède la fenêtre et ne peut pas être parallélisé : la tranche
  // à demander dépend du nombre de pages. Une page hors intervalle (`?page=99`)
  // doit ramener la DERNIÈRE page, jamais un écran vide qui laisserait croire
  // que tout a disparu. Deux allers-retours plutôt qu'un, pour une lecture qui
  // ne ment pas sur ce qu'elle montre.
  //
  // `created_at` seul n'est pas un ordre total : deux lignes créées dans la
  // même milliseconde pourraient se recouvrir d'une tranche à l'autre, ou en
  // manquer. `id` tranche les ex æquo.
  const { count: total, error: erreurTotal } = await supabase
    .from("devis")
    .select("id", { count: "exact", head: true })
    .eq("artisan_id", user.id);

  const pagination = paginer({ total: total ?? 0, page: pageDemandee });

  const { data: devisList, error: erreurLignes } = await supabase
    .from("devis")
    .select("id, numero, statut, total_ttc, total_ht, created_at, contenu")
    .eq("artisan_id", user.id)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(pagination.premier, pagination.dernier);

  // Un échec de chargement n'est pas un catalogue vide : ne jamais annoncer
  // « 0 devis » à un artisan dont on n'a simplement pas pu lire les données.
  const erreur = erreurTotal ?? erreurLignes;
  const resume = resumerListe({
    erreur,
    total,
    lignes: devisList,
    nom: { singulier: "devis", pluriel: "devis" },
    navigable: true,
  });
  if (resume.etat === "erreur") {
    reportLoadError("liste_devis", erreur ?? new Error("total de devis illisible"));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CHIFFRAGE"
        title="Mes devis"
        description={
          resume.etat === "pret"
            ? `${resume.libelle} · retrouve chaque chantier et son avancement.`
            : "Retrouve chaque chantier et son avancement."
        }
        action={(
          <Link href="/app/devis/nouveau" className={cn(buttonVariants(), primaryActionClass, "gap-2")}>
            <Plus className="h-4 w-4" />
            Nouveau devis
          </Link>
        )}
      />

      {resume.etat === "erreur" ? (
        <LoadErrorState quoi="tes devis" />
      ) : resume.etat === "vide" ? (
        <EmptyState
          icon={FileText}
          title="Aucun devis pour l’instant"
          description="Décris le chantier avec tes mots. 1minpro le transforme en devis clair, chiffré et prêt à envoyer."
          action={(
            <Link href="/app/devis/nouveau" className={cn(buttonVariants(), primaryActionClass, "gap-2")}>
              <Plus className="h-4 w-4" />
              Créer mon premier devis
            </Link>
          )}
        />
      ) : (
        <DataTableShell label="Liste des devis">
          <table className="min-w-[720px] w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-card text-left">
                <th className="px-4 py-3 font-medium text-muted-foreground">Numéro</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Objet</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Statut</th>
                <th className="px-4 py-3 font-medium text-muted-foreground text-right">Total TTC</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {(devisList ?? []).map((d) => {
                const statut = STATUT_LABELS[d.statut] ?? { label: d.statut, variant: "outline" as const };
                const titre = (d.contenu as { titre?: string })?.titre ?? "—";
                const date = new Date(d.created_at).toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                });
                return (
                  <tr key={d.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-4 py-3">
                      <Link href={`/app/devis/${d.id}`} className="font-mono text-primary hover:underline">
                        {d.numero}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-foreground max-w-xs truncate">{titre}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statut.variant}>{statut.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-foreground">
                      {d.total_ttc.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{date}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTableShell>
      )}

      {resume.etat === "pret" ? (
        <PaginationListe pagination={pagination} chemin="/app/devis" nom="devis" />
      ) : null}
    </div>
  );
}
