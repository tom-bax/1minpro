import Link from "next/link";
import { requireUser } from "@/lib/supabase/require-user";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Download, ReceiptText } from "lucide-react";
import { DataTableShell } from "@/components/app/data-table-shell";
import { EmptyState } from "@/components/app/empty-state";
import { LoadErrorState } from "@/components/app/load-error-state";
import { PageHeader } from "@/components/app/page-header";
import { reportLoadError } from "@/lib/list-state";
import { resumerListe, FENETRE_LISTE } from "@/lib/liste-totaux";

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
  const { supabase, user } = await requireUser();

  // Le TOTAL vient d'un comptage exact fait par Postgres : le plafond de 1000
  // lignes de PostgREST porte sur les lignes rendues, jamais sur `count`. Sur un
  // registre comptable, un compte de factures plafonné à 1000 sans le dire est
  // pire qu'ailleurs : c'est un chiffre faux sur une pièce qui fait foi.
  //
  // `created_at` seul n'est pas un ordre total : `id` tranche les ex æquo, sans
  // quoi deux tranches successives pourraient se recouvrir.
  const [
    { count: total, error: erreurTotal },
    { data: factures, error: erreurLignes },
  ] = await Promise.all([
    supabase
      .from("factures")
      .select("id", { count: "exact", head: true })
      .eq("artisan_id", user.id),
    supabase
      .from("factures")
      .select("id, numero, type, statut, total_ttc, net_a_payer_ttc, emise_le, created_at")
      .eq("artisan_id", user.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(0, FENETRE_LISTE - 1),
  ]);

  // Une lecture qui échoue ne doit jamais s'afficher comme « aucune facture » :
  // sur un registre comptable, l'inquiétude serait immédiate — et infondée.
  const erreur = erreurTotal ?? erreurLignes;
  const resume = resumerListe({
    erreur,
    total,
    lignes: factures,
    nom: { singulier: "facture", pluriel: "factures" },
  });
  if (resume.etat === "erreur") {
    reportLoadError("liste_factures", erreur ?? new Error("total de factures illisible"));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ENCAISSEMENTS"
        title="Mes factures"
        description={
          resume.etat === "pret"
            ? `${resume.libelle} · créées depuis tes devis acceptés.`
            : "Créées depuis tes devis acceptés."
        }
      />

      {resume.etat === "erreur" ? (
        <LoadErrorState quoi="tes factures" />
      ) : resume.etat === "vide" ? (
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
