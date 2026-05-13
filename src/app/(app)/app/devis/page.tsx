import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Plus, FileText } from "lucide-react";

const STATUT_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  brouillon: { label: "Brouillon", variant: "secondary" },
  envoyé: { label: "Envoyé", variant: "default" },
  signé: { label: "Signé", variant: "default" },
  refusé: { label: "Refusé", variant: "destructive" },
};

export default async function DevisPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: devisList } = await supabase
    .from("devis")
    .select("id, numero, statut, total_ttc, total_ht, created_at, contenu")
    .eq("artisan_id", user!.id)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mes devis</h1>
          <p className="mt-1 text-sm text-slate-500">
            {devisList?.length ?? 0} devis au total
          </p>
        </div>
        <Link href="/app/devis/nouveau" className={cn(buttonVariants(), "gap-2")}>
          <Plus className="h-4 w-4" />
          Nouveau devis
        </Link>
      </div>

      {!devisList?.length ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50">
            <FileText className="h-6 w-6 text-blue-600" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">Aucun devis pour l&apos;instant</h2>
          <p className="mt-2 text-sm text-slate-500">
            Génère ton premier devis en moins d&apos;une minute.
          </p>
          <Link href="/app/devis/nouveau" className={cn(buttonVariants(), "mt-6 gap-2")}>
            <Plus className="h-4 w-4" />
            Nouveau devis
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-left">
                <th className="px-4 py-3 font-medium text-slate-500">Numéro</th>
                <th className="px-4 py-3 font-medium text-slate-500">Objet</th>
                <th className="px-4 py-3 font-medium text-slate-500">Statut</th>
                <th className="px-4 py-3 font-medium text-slate-500 text-right">Total TTC</th>
                <th className="px-4 py-3 font-medium text-slate-500">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {devisList.map((d) => {
                const statut = STATUT_LABELS[d.statut] ?? { label: d.statut, variant: "outline" as const };
                const titre = (d.contenu as { titre?: string })?.titre ?? "—";
                const date = new Date(d.created_at).toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                });
                return (
                  <tr key={d.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <Link href={`/app/devis/${d.id}`} className="font-mono text-blue-600 hover:underline">
                        {d.numero}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-700 max-w-xs truncate">{titre}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statut.variant}>{statut.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {d.total_ttc.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{date}</td>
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
