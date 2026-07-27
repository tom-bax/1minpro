import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Plus, FileText } from "lucide-react";
import { DataTableShell } from "@/components/app/data-table-shell";
import { EmptyState } from "@/components/app/empty-state";
import { LoadErrorState } from "@/components/app/load-error-state";
import { PageHeader } from "@/components/app/page-header";
import { listState, reportLoadError } from "@/lib/list-state";

const primaryActionClass =
  "bg-[var(--brand-signal)] text-white shadow-[0_10px_30px_rgba(244,122,42,0.22)] hover:bg-[#dc641c]";

const STATUT_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  brouillon: { label: "Brouillon", variant: "secondary" },
  envoyé: { label: "Envoyé", variant: "default" },
  signé: { label: "Signé", variant: "default" },
  refusé: { label: "Refusé", variant: "destructive" },
};

export default async function DevisPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: devisList, error } = await supabase
    .from("devis")
    .select("id, numero, statut, total_ttc, total_ht, created_at, contenu")
    .eq("artisan_id", user!.id)
    .order("created_at", { ascending: false });

  // Un échec de chargement n'est pas un catalogue vide : ne jamais annoncer
  // « 0 devis » à un artisan dont on n'a simplement pas pu lire les données.
  const etat = listState(error, devisList);
  if (etat === "error") reportLoadError("liste_devis", error);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CHIFFRAGE"
        title="Mes devis"
        description={
          etat === "error"
            ? "Retrouve chaque chantier et son avancement."
            : `${devisList?.length ?? 0} devis au total · retrouve chaque chantier et son avancement.`
        }
        action={(
          <Link href="/app/devis/nouveau" className={cn(buttonVariants(), primaryActionClass, "gap-2")}>
            <Plus className="h-4 w-4" />
            Nouveau devis
          </Link>
        )}
      />

      {etat === "error" ? (
        <LoadErrorState quoi="tes devis" />
      ) : etat === "empty" ? (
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
    </div>
  );
}
