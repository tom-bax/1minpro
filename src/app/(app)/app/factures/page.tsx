import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Download, ReceiptText } from "lucide-react";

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

  const { data: factures } = await supabase
    .from("factures")
    .select("id, numero, type, statut, total_ttc, net_a_payer_ttc, emise_le, created_at")
    .eq("artisan_id", user!.id)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Mes factures</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {factures?.length ?? 0} facture{(factures?.length ?? 0) > 1 ? "s" : ""} — émises depuis tes devis acceptés
        </p>
      </div>

      {!factures?.length ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <ReceiptText className="h-6 w-6 text-primary" />
          </div>
          <h2 className="text-lg font-semibold text-foreground">Aucune facture pour l&apos;instant</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Facture un devis accepté depuis sa page pour créer ta première facture.
          </p>
          <Link href="/app/devis" className={cn(buttonVariants({ variant: "outline" }), "mt-6")}>
            Voir mes devis
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <table className="w-full text-sm">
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
              {factures.map((f) => {
                const st = STATUT_LABELS[f.statut] ?? STATUT_LABELS.emise;
                return (
                  <tr key={f.id} className="border-b border-border last:border-0">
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
                      <a
                        href={`/api/factures/${f.id}/pdf`}
                        download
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
        </div>
      )}
    </div>
  );
}
