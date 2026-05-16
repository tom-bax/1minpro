import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { DevisContenu } from "@/types/devis";
import { ChatPanel } from "@/components/chat/ChatPanel";

const STATUT_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
  brouillon: { label: "Brouillon", variant: "secondary" },
  envoye: { label: "Envoyé", variant: "default" },
  accepte: { label: "Accepté", variant: "default" },
  refuse: { label: "Refusé", variant: "outline" },
};

export default async function DevisDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: devis } = await supabase
    .from("devis")
    .select("*")
    .eq("id", id)
    .eq("artisan_id", user!.id)
    .single();

  if (!devis) notFound();

  const contenu = devis.contenu as unknown as DevisContenu;
  const statut = STATUT_LABELS[devis.statut] ?? STATUT_LABELS.brouillon;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">{devis.numero}</p>
          <h1 className="text-2xl font-bold text-slate-900">{contenu.titre}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={statut.variant}>{statut.label}</Badge>
          <a href={`/api/pdf/${id}`} download className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            <Download className="h-4 w-4 mr-2" />
            PDF
          </a>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="grid grid-cols-[1fr_80px_80px_100px_70px_90px] gap-2 px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500 uppercase tracking-wide">
          <span>Description</span>
          <span className="text-right">Qté</span>
          <span>Unité</span>
          <span className="text-right">PU HT</span>
          <span className="text-right">TVA</span>
          <span className="text-right">Total HT</span>
        </div>
        {contenu.lignes.map((l, i) => (
          <div
            key={i}
            className="grid grid-cols-[1fr_80px_80px_100px_70px_90px] gap-2 px-4 py-2 items-center border-b border-slate-100 last:border-0 text-sm"
          >
            <span className="text-slate-900">{l.description}</span>
            <span className="text-right text-slate-700">{l.quantite}</span>
            <span className="text-slate-500">{l.unite}</span>
            <span className="text-right text-slate-700">
              {l.prix_unitaire_ht.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €
            </span>
            <span className="text-right text-slate-500">{l.tva}%</span>
            <span className="text-right font-medium text-slate-900">
              {l.total_ht.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €
            </span>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <div className="w-64 rounded-xl border border-slate-200 bg-white p-4 space-y-2 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Total HT</span>
            <span>{contenu.total_ht.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>TVA</span>
            <span>{contenu.total_tva.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</span>
          </div>
          <div className="flex justify-between font-bold text-slate-900 text-base border-t pt-2 mt-2">
            <span>Total TTC</span>
            <span>{contenu.total_ttc.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</span>
          </div>
        </div>
      </div>

      {contenu.delai_realisation && (
        <p className="text-sm text-slate-500">
          Délai : <span className="font-medium">{contenu.delai_realisation}</span>
          {" · "}
          Validité : <span className="font-medium">{contenu.validite_jours} jours</span>
        </p>
      )}

      {/* Chatbot IA — modification en langage naturel */}
      <ChatPanel
        devisId={id}
        devisActuel={contenu}
        onDevisUpdated={() => {}}
      />
    </div>
  );
}
