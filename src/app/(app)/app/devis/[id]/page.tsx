import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/require-user";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Download, CheckCircle2, Send, XCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { DevisContenu } from "@/types/devis";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { SendDevisDialog } from "./_components/send-devis-dialog";
import { FacturerDialog } from "./_components/facturer-dialog";
import { getSiteOrigin } from "@/lib/url";
import { buildShareUrl } from "@/lib/devis/share";
import { PageHeader } from "@/components/app/page-header";
import { LoadErrorState } from "@/components/app/load-error-state";
import { reportLoadError } from "@/lib/list-state";
import { decideProfil } from "@/lib/profil/lecture";

const STATUT_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
  brouillon: { label: "Brouillon", variant: "secondary" },
  envoye: { label: "Envoyé", variant: "default" },
  accepte: { label: "Accepté", variant: "default" },
  refuse: { label: "Refusé", variant: "outline" },
};

function formatDateTime(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function DevisDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await requireUser();

  const { data: devis, error } = await supabase
    .from("devis")
    .select("*")
    .eq("id", id)
    .eq("artisan_id", user.id)
    .maybeSingle();

  // Une lecture en échec affichait un 404 : l'artisan cliquait sur SON devis et
  // apprenait qu'il n'existe pas. `maybeSingle()` sépare « pas de ligne » de
  // « requête échouée » ; seule la première justifie un 404.
  if (error) {
    reportLoadError("devis_detail", error);
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader eyebrow="CHIFFRAGE" title="Devis" description="Le détail de ce chantier." />
        <LoadErrorState quoi="ce devis" />
      </div>
    );
  }

  if (!devis) notFound();

  const contenu = devis.contenu as unknown as DevisContenu;
  const statut = STATUT_LABELS[devis.statut] ?? STATUT_LABELS.brouillon;

  // Email client par défaut (pré-remplit le dialog d'envoi)
  let clientEmail: string | null = null;
  if (devis.client_id) {
    const { data: client } = await supabase
      .from("clients")
      .select("email")
      .eq("id", devis.client_id)
      .single();
    clientEmail = client?.email ?? null;
  }

  const existingShareUrl = devis.share_token
    ? buildShareUrl(await getSiteOrigin(), devis.share_token)
    : null;

  // Pourcentage d'acompte par défaut (pré-remplit le dialog de facturation).
  const profilFacturationRead = await supabase
    .from("profiles")
    .select("acompte_pct, siret")
    .eq("id", user.id)
    .maybeSingle();
  const profilFacturation = profilFacturationRead.data;
  const acomptePctDefault = profilFacturation?.acompte_pct ?? 30;
  // Le SIRET conditionne la génération du PDF. Le dire ICI, avant le clic :
  // sinon l'artisan ne le découvre qu'en butant sur le bouton, au moment où il
  // cherche à envoyer son devis.
  //
  // Mais on ne l'affirme que si on a LU le profil : sur une panne de lecture,
  // `!undefined?.trim()` réclamait un SIRET à un artisan qui l'avait rempli.
  // Se tromper sur ce qu'il a déjà fait est le plus sûr moyen de lui faire
  // douter du reste. Le PDF, lui, a son propre garde-fou au moment du clic.
  const siretManquant =
    decideProfil(profilFacturationRead) === "ok" && !profilFacturation?.siret?.trim();

  const envoyeLe = formatDateTime(devis.envoye_le);
  const accepteLe = formatDateTime(devis.accepte_le);
  const refuseLe = formatDateTime(devis.refuse_le);
  const estFige = devis.statut === "accepte" || devis.statut === "refuse";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{devis.numero}</p>
          <h1 className="text-2xl font-bold text-foreground">{contenu.titre}</h1>
        </div>
        {/* `flex-wrap` : sur un devis ACCEPTÉ, cette barre porte quatre actions
            (statut, PDF, envoyer, facturer). Sans retour à la ligne, la
            dernière commençait à 386 px dans un écran de 390 — « Facturer »
            était donc hors de l'écran au téléphone, c'est-à-dire que l'artisan
            ne pouvait pas encaisser depuis son chantier. Mesuré, pas supposé. */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={statut.variant}>{statut.label}</Badge>
          {/* Pas de `download` : il forcerait l'enregistrement de TOUTE réponse,
              y compris la page qui explique qu'il manque le SIRET. Le
              téléchargement reste déclenché par `Content-Disposition` côté
              route quand le PDF est réellement produit. */}
          <a href={`/api/pdf/${id}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            <Download className="h-4 w-4 mr-2" />
            PDF
          </a>
          <SendDevisDialog
            devisId={id}
            numero={devis.numero}
            defaultEmail={clientEmail}
            existingShareUrl={existingShareUrl}
          />
          {devis.statut === "accepte" && (
            <FacturerDialog devisId={id} numero={devis.numero} defaultAcomptePct={acomptePctDefault} />
          )}
        </div>
      </div>

      {siretManquant && (
        <section className="rounded-sm border border-[var(--brand-signal)]/45 bg-[var(--brand-signal)]/[0.06] px-5 py-4">
          <p className="text-sm font-semibold text-[var(--brand-signal-texte)]">
            Ajoute ton SIRET pour générer le PDF
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            C’est la mention qui identifie ton entreprise sur le devis : sans elle,
            le document ne peut pas être produit.{" "}
            <Link href="/app/profil" className="font-semibold text-foreground underline underline-offset-2">
              Compléter mon entreprise
            </Link>
          </p>
        </section>
      )}

      {/* Timeline de statut */}
      {(envoyeLe || accepteLe || refuseLe) && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
          {envoyeLe && (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Send className="h-4 w-4 text-primary" />
              Envoyé le <span className="font-medium text-foreground">{envoyeLe}</span>
            </span>
          )}
          {accepteLe && (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              Accepté le <span className="font-medium text-foreground">{accepteLe}</span>
              {devis.signature_client && (
                <span className="text-muted-foreground">· signé {devis.signature_client}</span>
              )}
            </span>
          )}
          {refuseLe && (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <XCircle className="h-4 w-4 text-muted-foreground" />
              Refusé le <span className="font-medium text-foreground">{refuseLe}</span>
            </span>
          )}
          {devis.statut === "envoye" && !accepteLe && !refuseLe && (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="h-4 w-4" />
              En attente de réponse du client
            </span>
          )}
        </div>
      )}

      {/* Les 6 colonnes réclament 420 px de largeurs fixes : elles ne tiennent pas
          sur un téléphone. En dessous de `sm`, chaque poste se lit empilé avec ses
          libellés — exactement ce que voit déjà le client sur /devis/[token].
          À partir de `sm`, la grille d'origine est restituée à l'identique. */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="hidden gap-2 px-4 py-2 bg-card border-b border-border text-xs font-medium text-muted-foreground uppercase tracking-wide sm:grid sm:grid-cols-[1fr_80px_80px_100px_70px_90px]">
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
            className="grid grid-cols-2 gap-1 px-4 py-2.5 items-center border-b border-border last:border-0 text-sm sm:grid-cols-[1fr_80px_80px_100px_70px_90px] sm:gap-2 sm:py-2"
          >
            <span className="col-span-2 text-foreground sm:col-span-1">{l.description}</span>
            <span className="text-muted-foreground sm:text-right sm:text-foreground">
              <span className="sm:hidden">Qté </span>
              {l.quantite}
            </span>
            <span className="text-muted-foreground">{l.unite}</span>
            <span className="text-muted-foreground sm:text-right sm:text-foreground">
              <span className="sm:hidden">PU HT </span>
              {l.prix_unitaire_ht.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €
            </span>
            <span className="text-muted-foreground sm:text-right">
              <span className="sm:hidden">TVA </span>
              {l.tva}%
            </span>
            <span className="text-right font-medium text-foreground">
              {l.total_ht.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €
            </span>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <div className="w-64 rounded-xl border border-border bg-card p-4 space-y-2 text-sm">
          <div className="flex justify-between text-muted-foreground">
            <span>Total HT</span>
            <span>{contenu.total_ht.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>TVA</span>
            <span>{contenu.total_tva.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</span>
          </div>
          <div className="flex justify-between font-bold text-foreground text-base border-t pt-2 mt-2">
            <span>Total TTC</span>
            <span>{contenu.total_ttc.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</span>
          </div>
        </div>
      </div>

      {contenu.delai_realisation && (
        <p className="text-sm text-muted-foreground">
          Délai : <span className="font-medium">{contenu.delai_realisation}</span>
          {" · "}
          Validité : <span className="font-medium">{contenu.validite_jours} jours</span>
        </p>
      )}

      {/* Chatbot IA — modification en langage naturel.
          Désactivé une fois le devis accepté/refusé pour préserver l'intégrité. */}
      {estFige ? (
        <p className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          Ce devis est {devis.statut === "accepte" ? "accepté" : "refusé"} : il ne peut plus être modifié.
        </p>
      ) : (
        <ChatPanel devisId={id} devisActuel={contenu} />
      )}
    </div>
  );
}
