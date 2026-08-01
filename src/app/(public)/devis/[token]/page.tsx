import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { isShareValid } from "@/lib/devis/share";
import { reportLoadError } from "@/lib/list-state";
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
    <div className="lp-light min-h-screen bg-[#f4f1ea] px-4 py-8 text-[#172b3d] sm:py-12">
      <div className="mx-auto w-full max-w-3xl">{children}</div>
    </div>
  );
}

function ErrorState({ title, message }: { title: string; message: string }) {
  return (
    <Shell>
      <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-foreground">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <a href="https://1minpro.com" className="mt-6 inline-block text-sm font-medium text-primary hover:underline">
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

  // `maybeSingle()` et non `single()` : `single()` renvoie une ERREUR quand il n'y
  // a aucune ligne, ce qui rend « lien inconnu » et « base injoignable »
  // indiscernables. `maybeSingle()` sépare proprement les deux.
  const { data: devis, error } = await admin
    .from("devis")
    .select("id, numero, statut, contenu, created_at, share_expires_at, accepte_le, refuse_le, signature_client, artisan_id, client_id")
    .eq("share_token", token)
    .maybeSingle();

  // C'est le CLIENT de l'artisan qui lit cette page. Lui annoncer que le devis
  // « n'existe plus » parce qu'une requête a échoué, c'est faire passer l'artisan
  // pour quelqu'un qui envoie des liens morts — au moment précis où il attend une
  // signature. Et l'artisan ne le saura jamais.
  if (error) {
    reportLoadError("devis_public", error);
    return (
      <ErrorState
        title="Devis momentanément indisponible"
        message="Le devis existe bien, mais nous n'arrivons pas à l'afficher à l'instant. Réessayez dans quelques minutes — le lien reste valable."
      />
    );
  }

  if (!devis) {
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

  const [artisanRead, clientRead] = await Promise.all([
    admin
      .from("profiles")
      .select("raison_sociale, siret, adresse_complete, telephone, email_pro, mediateur_nom, mediateur_url, acompte_pct, delai_paiement_jours")
      .eq("id", devis.artisan_id)
      .maybeSingle(),
    devis.client_id
      ? admin.from("clients").select("nom, adresse, telephone, email").eq("id", devis.client_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  // Le raisonnement du bloc précédent vaut mot pour mot ici, et ces deux
  // lectures-là y échappaient. Sans le profil, la page annonce « Devis présenté
  // par votre artisan », sans nom d'entreprise, sans mentions légales, et le
  // bouton PDF disparaît : le client reçoit un document anonyme qui ressemble à
  // un lien douteux — au moment précis où l'artisan attend une signature.
  if (artisanRead.error || clientRead.error) {
    reportLoadError("devis_public_parties", artisanRead.error ?? clientRead.error);
    return (
      <ErrorState
        title="Devis momentanément indisponible"
        message="Le devis existe bien, mais nous n'arrivons pas à l'afficher à l'instant. Réessayez dans quelques minutes — le lien reste valable."
      />
    );
  }

  const artisan = artisanRead.data;
  const client = clientRead.data;

  const accepteLe = fmtDate(devis.accepte_le);
  const refuseLe = fmtDate(devis.refuse_le);
  const pdfUrl = `/api/public/devis/${token}/pdf`;
  // Sans SIRET, la route refuse d'éditer un document non conforme : ne pas
  // proposer au client un bouton qui ne mène nulle part.
  const pdfDisponible = Boolean(artisan?.siret?.trim());

  return (
    <Shell>
      {/* En-tête artisan */}
      <div className="mb-4 flex items-start justify-between">
        <div>
          <p className="text-lg font-extrabold tracking-tight text-primary">1minpro</p>
          <p className="mt-0.5 text-sm text-muted-foreground">Devis présenté par {artisan?.raison_sociale ?? "votre artisan"}</p>
        </div>
        {pdfDisponible && (
          <a
            href={pdfUrl}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-card"
          >
            <Download className="h-4 w-4" />
            PDF
          </a>
        )}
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
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          <XCircle className="h-5 w-5 text-muted-foreground" />
          <span>Devis refusé{refuseLe ? ` le ${refuseLe}` : ""}.</span>
        </div>
      )}

      {/* Carte devis */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {/* Bandeau */}
        <div className="flex items-start justify-between border-b border-border px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Devis</p>
            <h1 className="text-xl font-bold text-foreground">{contenu.titre}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">N° {devis.numero}</p>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            {fmtDate(devis.created_at) && <p>Émis le {fmtDate(devis.created_at)}</p>}
            <p>Validité : {contenu.validite_jours} jours</p>
          </div>
        </div>

        {/* Parties */}
        <div className="grid gap-4 border-b border-border px-5 py-4 sm:grid-cols-2 sm:px-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Prestataire</p>
            <p className="mt-1 text-sm font-medium text-foreground">{artisan?.raison_sociale}</p>
            {artisan?.adresse_complete && <p className="text-sm text-muted-foreground">{artisan.adresse_complete}</p>}
            {artisan?.telephone && <p className="text-sm text-muted-foreground">{artisan.telephone}</p>}
            {artisan?.siret && <p className="mt-0.5 text-xs text-muted-foreground">SIRET {artisan.siret}</p>}
          </div>
          {client && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Client</p>
              <p className="mt-1 text-sm font-medium text-foreground">{client.nom}</p>
              {client.adresse && <p className="text-sm text-muted-foreground">{client.adresse}</p>}
              {client.telephone && <p className="text-sm text-muted-foreground">{client.telephone}</p>}
            </div>
          )}
        </div>

        {/* Description */}
        {contenu.description_travaux && (
          <div className="border-b border-border px-5 py-3 text-sm text-muted-foreground sm:px-6">
            {contenu.description_travaux}
          </div>
        )}

        {/* Lignes */}
        <div className="px-2 py-2 sm:px-3">
          <div className="hidden grid-cols-[1fr_60px_70px_90px_60px_90px] gap-2 px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground sm:grid">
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
              className="grid grid-cols-2 items-center gap-1 border-t border-border px-3 py-2.5 text-sm sm:grid-cols-[1fr_60px_70px_90px_60px_90px] sm:gap-2"
            >
              <span className="col-span-2 text-foreground sm:col-span-1">{l.description}</span>
              <span className="text-muted-foreground sm:text-right sm:text-foreground">
                <span className="text-muted-foreground sm:hidden">Qté </span>{l.quantite}
              </span>
              <span className="text-muted-foreground">{l.unite}</span>
              <span className="text-muted-foreground sm:text-right sm:text-foreground">{eur(l.prix_unitaire_ht)}</span>
              <span className="text-muted-foreground sm:text-right">{l.tva}%</span>
              <span className="text-right font-medium text-foreground">{eur(l.total_ht)}</span>
            </div>
          ))}
        </div>

        {/* Totaux */}
        <div className="flex justify-end border-t border-border px-5 py-4 sm:px-6">
          <div className="w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Total HT</span>
              <span>{eur(contenu.total_ht)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>TVA</span>
              <span>{eur(contenu.total_tva)}</span>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-bold text-foreground">
              <span>Total TTC</span>
              <span>{eur(contenu.total_ttc)}</span>
            </div>
            {(artisan?.acompte_pct ?? 0) > 0 && (
              <div className="flex justify-between pt-1 text-xs text-primary">
                <span>Acompte à la signature ({artisan!.acompte_pct}%)</span>
                <span>{eur(contenu.total_ttc * (artisan!.acompte_pct! / 100))}</span>
              </div>
            )}
          </div>
        </div>

        {/* Conditions */}
        {contenu.conditions && (
          <div className="border-t border-border bg-card/60 px-5 py-3 text-xs leading-relaxed text-muted-foreground sm:px-6">
            <span className="font-medium text-muted-foreground">Conditions : </span>
            {contenu.conditions}
          </div>
        )}
      </div>

      {/* Actions ou attente */}
      <div className="mt-5">
        {devis.statut === "envoye" ? (
          <DevisPublicActions token={token} />
        ) : devis.statut === "brouillon" ? (
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            Ce devis n&apos;est pas encore finalisé par l&apos;artisan.
          </div>
        ) : null}
      </div>

      {/* Pied légal */}
      <div className="mt-6 text-center text-xs text-muted-foreground">
        {artisan?.mediateur_nom && (
          <p>
            Médiateur de la consommation : {artisan.mediateur_nom}
            {artisan.mediateur_url ? ` — ${artisan.mediateur_url}` : ""}
          </p>
        )}
        <p className="mt-1">
          Devis sécurisé ·{" "}
          <a href="https://1minpro.com" className="font-medium text-primary hover:underline">
            Propulsé par 1minpro
          </a>
        </p>
      </div>
    </Shell>
  );
}
