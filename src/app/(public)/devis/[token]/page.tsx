import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { isShareValid } from "@/lib/devis/share";
import type { DevisContenu } from "@/types/devis";
import { DevisPublicActions } from "./_components/devis-public-actions";
import { CheckCircle2, XCircle, Download, Clock } from "lucide-react";

export const metadata: Metadata = {
  title: "Votre devis — 1minpro",
  robots: { index: false, follow: false },
};

function eur(n: number): string {
  return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function fmtDate(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-100 px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-3xl">{children}</div>
    </div>
  );
}

function ErrorState({ title, message }: { title: string; message: string }) {
  return (
    <Shell>
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">{message}</p>
        <a href="https://1minpro.com" className="mt-6 inline-block text-sm font-medium text-blue-600 hover:underline">
          Propulsé par 1minpro
        </a>
      </div>
    </Shell>
  );
}

export default async function DevisPublicPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const admin = createAdminClient();

  const { data: devis, error } = await admin
    .from("devis")
    .select("id, numero, statut, contenu, created_at, share_expires_at, accepte_le, refuse_le, signature_client, artisan_id, client_id")
    .eq("share_token", token)
    .single();

  if (error || !devis) {
    return <ErrorState title="Devis introuvable" message="Ce lien est invalide ou le devis n'existe plus." />;
  }

  if (!isShareValid(devis.share_expires_at)) {
    return (
      <ErrorState
        title="Lien expiré"
        message="Ce devis n'est plus consultable en ligne. Contactez votre artisan pour recevoir un nouveau lien."
      />
    );
  }

  const contenu = devis.contenu as unknown as DevisContenu;

  const [{ data: artisan }, { data: client }] = await Promise.all([
    admin
      .from("profiles")
      .select("raison_sociale, siret, adresse_complete, telephone, email_pro, mediateur_nom, mediateur_url, acompte_pct, delai_paiement_jours")
      .eq("id", devis.artisan_id)
      .single(),
    devis.client_id
      ? admin.from("clients").select("nom, adresse, telephone, email").eq("id", devis.client_id).single()
      : Promise.resolve({ data: null }),
  ]);

  const accepteLe = fmtDate(devis.accepte_le);
  const refuseLe = fmtDate(devis.refuse_le);
  const pdfUrl = `/api/public/devis/${token}/pdf`;

  return (
    <Shell>
      {/* En-tête artisan */}
      <div className="mb-4 flex items-start justify-between">
        <div>
          <p className="text-lg font-extrabold tracking-tight text-blue-600">1minpro</p>
          <p className="mt-0.5 text-sm text-slate-500">Devis présenté par {artisan?.raison_sociale ?? "votre artisan"}</p>
        </div>
        <a
          href={pdfUrl}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          PDF
        </a>
      </div>

      {/* Bannière de statut */}
      {devis.statut === "accepte" && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="h-5 w-5" />
          <span>
            Devis accepté{accepteLe ? ` le ${accepteLe}` : ""}
            {devis.signature_client ? ` · signé ${devis.signature_client}` : ""}.
          </span>
        </div>
      )}
      {devis.statut === "refuse" && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <XCircle className="h-5 w-5 text-slate-400" />
          <span>Devis refusé{refuseLe ? ` le ${refuseLe}` : ""}.</span>
        </div>
      )}

      {/* Carte devis */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Bandeau */}
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Devis</p>
            <h1 className="text-xl font-bold text-slate-900">{contenu.titre}</h1>
            <p className="mt-0.5 text-sm text-slate-500">N° {devis.numero}</p>
          </div>
          <div className="text-right text-xs text-slate-500">
            {fmtDate(devis.created_at) && <p>Émis le {fmtDate(devis.created_at)}</p>}
            <p>Validité : {contenu.validite_jours} jours</p>
          </div>
        </div>

        {/* Parties */}
        <div className="grid gap-4 border-b border-slate-100 px-5 py-4 sm:grid-cols-2 sm:px-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Prestataire</p>
            <p className="mt-1 text-sm font-medium text-slate-900">{artisan?.raison_sociale}</p>
            {artisan?.adresse_complete && <p className="text-sm text-slate-500">{artisan.adresse_complete}</p>}
            {artisan?.telephone && <p className="text-sm text-slate-500">{artisan.telephone}</p>}
            {artisan?.siret && <p className="mt-0.5 text-xs text-slate-400">SIRET {artisan.siret}</p>}
          </div>
          {client && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Client</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{client.nom}</p>
              {client.adresse && <p className="text-sm text-slate-500">{client.adresse}</p>}
              {client.telephone && <p className="text-sm text-slate-500">{client.telephone}</p>}
            </div>
          )}
        </div>

        {/* Description */}
        {contenu.description_travaux && (
          <div className="border-b border-slate-100 px-5 py-3 text-sm text-slate-600 sm:px-6">
            {contenu.description_travaux}
          </div>
        )}

        {/* Lignes */}
        <div className="px-2 py-2 sm:px-3">
          <div className="hidden grid-cols-[1fr_60px_70px_90px_60px_90px] gap-2 px-3 py-2 text-xs font-medium uppercase tracking-wide text-slate-400 sm:grid">
            <span>Désignation</span>
            <span className="text-right">Qté</span>
            <span>Unité</span>
            <span className="text-right">PU HT</span>
            <span className="text-right">TVA</span>
            <span className="text-right">Total HT</span>
          </div>
          {contenu.lignes.map((l, i) => (
            <div
              key={i}
              className="grid grid-cols-2 items-center gap-1 border-t border-slate-50 px-3 py-2.5 text-sm sm:grid-cols-[1fr_60px_70px_90px_60px_90px] sm:gap-2"
            >
              <span className="col-span-2 text-slate-900 sm:col-span-1">{l.description}</span>
              <span className="text-slate-500 sm:text-right sm:text-slate-700">
                <span className="text-slate-400 sm:hidden">Qté </span>{l.quantite}
              </span>
              <span className="text-slate-500">{l.unite}</span>
              <span className="text-slate-500 sm:text-right sm:text-slate-700">{eur(l.prix_unitaire_ht)}</span>
              <span className="text-slate-400 sm:text-right">{l.tva}%</span>
              <span className="text-right font-medium text-slate-900">{eur(l.total_ht)}</span>
            </div>
          ))}
        </div>

        {/* Totaux */}
        <div className="flex justify-end border-t border-slate-100 px-5 py-4 sm:px-6">
          <div className="w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-500">
              <span>Total HT</span>
              <span>{eur(contenu.total_ht)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>TVA</span>
              <span>{eur(contenu.total_tva)}</span>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-bold text-slate-900">
              <span>Total TTC</span>
              <span>{eur(contenu.total_ttc)}</span>
            </div>
            {(artisan?.acompte_pct ?? 0) > 0 && (
              <div className="flex justify-between pt-1 text-xs text-blue-600">
                <span>Acompte à la signature ({artisan!.acompte_pct}%)</span>
                <span>{eur(contenu.total_ttc * (artisan!.acompte_pct! / 100))}</span>
              </div>
            )}
          </div>
        </div>

        {/* Conditions */}
        {contenu.conditions && (
          <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs leading-relaxed text-slate-500 sm:px-6">
            <span className="font-medium text-slate-600">Conditions : </span>
            {contenu.conditions}
          </div>
        )}
      </div>

      {/* Actions ou attente */}
      <div className="mt-5">
        {devis.statut === "envoye" ? (
          <DevisPublicActions token={token} />
        ) : devis.statut === "brouillon" ? (
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-500">
            <Clock className="h-4 w-4" />
            Ce devis n&apos;est pas encore finalisé par l&apos;artisan.
          </div>
        ) : null}
      </div>

      {/* Pied légal */}
      <div className="mt-6 text-center text-xs text-slate-400">
        {artisan?.mediateur_nom && (
          <p>
            Médiateur de la consommation : {artisan.mediateur_nom}
            {artisan.mediateur_url ? ` — ${artisan.mediateur_url}` : ""}
          </p>
        )}
        <p className="mt-1">
          Devis sécurisé ·{" "}
          <a href="https://1minpro.com" className="font-medium text-blue-600 hover:underline">
            Propulsé par 1minpro
          </a>
        </p>
      </div>
    </Shell>
  );
}
