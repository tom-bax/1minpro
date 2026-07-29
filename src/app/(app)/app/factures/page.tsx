import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Download, ReceiptText } from "lucide-react";
import { DataTableShell } from "@/components/app/data-table-shell";
import { EmptyState } from "@/components/app/empty-state";
import { LoadErrorState } from "@/components/app/load-error-state";
import { PageHeader } from "@/components/app/page-header";
import { listState, reportLoadError } from "@/lib/list-state";

const TYPE_LABELS: Record<string, string> = {
  acompte: "Acompte",
  situation: "Situation",
  solde: "Solde",
  avoir: "Avoir",
};

const STATUT_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
  brouillon: { label: "Brouillon", variant: "secondary" },
  emise: { label: "Émise", variant: "default" },
  payee: { label: "Payée", variant: "default" },
  annulee: { label: "Annulée", variant: "outline" },
};

function eur(n: number | null): string {
  return (n ?? 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}
function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

export default async function FacturesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: factures, error } = await supabase
    .from("factures")
    .select("id, numero, type, statut, total_ttc, net_a_payer_ttc, emise_le, created_at")
    .eq("artisan_id", user!.id)
    .order("created_at", { ascending: false });

  // Une lecture qui échoue ne doit jamais s'afficher comme « aucune facture » :
  // sur un registre comptable, l'inquiétude serait immédiate — et infondée.
  const etat = listState(error, factures);
  if (etat === "error") reportLoadError("liste_factures", error);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ENCAISSEMENTS"
        title="Mes factures"
        description={
          etat === "error"
            ? "Créées depuis tes devis acceptés."
            : `${factures?.length ?? 0} facture${(factures?.length ?? 0) > 1 ? "s" : ""} · créées depuis tes devis acceptés.`
        }
      />

      {etat === "error" ? (
        <LoadErrorState quoi="tes factures" />
      ) : etat === "empty" ? (
        <EmptyState
          icon={ReceiptText}
          title="Aucune facture pour l’instant"
          description="Dès qu’un devis est accepté, ouvre-le pour générer l’acompte, une situation ou la facture de solde."
          action={(
            <Link href="/app/devis" className={buttonVariants({ variant: "outline" })}>
              Voir mes devis
            </Link>
          )}
        />
      ) : (
        <DataTableShell label="Liste des factures">
          <table className="min-w-[760px] w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 font-medium text-muted-foreground">Numéro</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Type</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Date</th>
                <th className="px-4 py-3 font-medium text-muted-foreground text-right">Montant TTC</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Statut</th>
                <th className="px-4 py-3 font-medium text-muted-foreground text-right">PDF</th>
              </tr>
            </thead>
            <tbody>
              {(factures ?? []).map((f) => {
                const st = STATUT_LABELS[f.statut] ?? STATUT_LABELS.emise;
                return (
                  <tr key={f.id} className="border-b border-white/10 transition-colors last:border-0 hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-medium text-foreground">{f.numero ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{TYPE_LABELS[f.type] ?? f.type}</td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(f.emise_le)}</td>
                    <td className="px-4 py-3 text-right font-medium text-foreground">
                      {eur(f.net_a_payer_ttc ?? f.total_ttc)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={st.variant}>{st.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {/* Sans `download` : voir /app/devis/[id] — il ferait
                          enregistrer la page d'erreur au lieu de l'afficher. */}
                      <a
                        href={`/api/factures/${f.id}/pdf`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </a>
                    </td>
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
