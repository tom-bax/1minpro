import { NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { createClient } from "@/lib/supabase/server";
import { FacturePDF } from "@/components/pdf/FacturePDF";
import { buildMentionsLegales } from "@/lib/facturation/mentions";
import type { FactureContenu, FactureType } from "@/lib/facturation/types";
import type { FactureArtisanInfo } from "@/components/pdf/FacturePDF";
import { assessPdfReadiness } from "@/lib/devis/pdf-readiness";
import { pdfBlockedResponse } from "@/lib/devis/pdf-blocked-page";
import { decideProfil, PROFIL_INDISPONIBLE } from "@/lib/profil/lecture";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Ouverte par un lien du navigateur : un JSON d'erreur s'afficherait tel quel.
  if (!user) {
    return pdfBlockedResponse({
      titre: "Ta session a expiré",
      message: "Reconnecte-toi pour ouvrir cette facture en PDF — rien n'est perdu.",
      lien: { href: "/login", label: "Me reconnecter" },
    });
  }

  // RLS + filtre explicite : l'artisan ne voit que ses factures.
  const { data: facture, error } = await supabase
    .from("factures")
    .select("id, numero, type, contenu, emise_le, net_a_payer_ttc, artisan_id, client_id")
    .eq("id", id)
    .eq("artisan_id", user.id)
    // Distinguer « facture absente » de « registre illisible » : sur un
    // document comptable, annoncer une annulation qui n'a pas eu lieu est pire
    // que de dire qu'on ne sait pas.
    .maybeSingle();
  if (error) {
    return pdfBlockedResponse({
      titre: "Facture momentanément indisponible",
      message: "Ta facture n'a pas pu être chargée. Elle n'a pas bougé — réessaie dans un moment.",
      lien: { href: "/app/factures", label: "Revenir aux factures" },
    });
  }
  if (!facture) {
    return pdfBlockedResponse({
      titre: "Cette facture est introuvable",
      message: "Elle a peut-être été annulée. Reviens à tes factures pour vérifier.",
      lien: { href: "/app/factures", label: "Voir mes factures" },
    });
  }

  const profilRead = await supabase
    .from("profiles")
    .select(
      "raison_sociale, siret, adresse_complete, telephone, email_pro, tva_intra, assurance_decennale, mediateur_nom, mediateur_url, delai_paiement_jours"
    )
    .eq("id", user.id)
    .maybeSingle();

  // Un profil illisible n'est pas un profil sans SIRET : l'artisan qui a rempli
  // son entreprise se voyait réclamer une information déjà fournie, au moment
  // précis où il essaie d'envoyer son devis.
  if (decideProfil(profilRead) === "refus") {
    return pdfBlockedResponse({
      titre: "Tes informations n'ont pas pu être chargées",
      message: PROFIL_INDISPONIBLE,
      lien: null,
    });
  }
  const profile = profilRead.data;

  // Même garde-fou que le PDF de devis — message centralisé, une seule source.
  if (!profile?.siret) {
    return pdfBlockedResponse();
  }
  const readiness = assessPdfReadiness(profile);
  if (readiness.ok && readiness.warnings.length > 0) {
    console.warn(
      `[pdf-facture] facture=${id} mentions légales incomplètes: ${readiness.warnings.join(", ")}`
    );
  }

  // Un client qu'on n'a pas pu LIRE n'est pas un facture sans client. Avec
  // `.data` seul, l'échec de lecture produisait une facture adressée à
  // « Client », sans adresse — envoyé au vrai client. On ne génère pas.
  const clientRead = facture.client_id
    ? await supabase.from("clients").select("nom, adresse").eq("id", facture.client_id).maybeSingle()
    : null;
  if (clientRead?.error) {
    return pdfBlockedResponse({
      titre: "Coordonnées client indisponibles",
      message:
        "Les coordonnées de ton client n'ont pas pu être chargées. Une facture doit porter le nom de son destinataire — réessaie dans un moment.",
      lien: { href: "/app/factures", label: "Revenir aux factures" },
    });
  }
  const clientData = clientRead?.data ?? null;

  const contenu = facture.contenu as unknown as FactureContenu;
  const decennale = profile.assurance_decennale as { assureur?: string; numero_contrat?: string } | null;

  const mentions = buildMentionsLegales({
    siret: profile.siret,
    tvaIntracom: profile.tva_intra,
    assuranceDecennale: decennale?.assureur
      ? `${decennale.assureur}${decennale.numero_contrat ? " n°" + decennale.numero_contrat : ""}`
      : null,
    mediateurNom: profile.mediateur_nom,
    mediateurUrl: profile.mediateur_url,
    delaiPaiementJours: profile.delai_paiement_jours,
  });

  const artisan: FactureArtisanInfo = {
    raison_sociale: profile.raison_sociale ?? "Artisan",
    siret: profile.siret,
    adresse_complete: profile.adresse_complete,
    telephone: profile.telephone,
    email_pro: profile.email_pro,
    tva_intra: profile.tva_intra,
  };

  const pdfBuffer = await renderToBuffer(
    createElement(FacturePDF, {
      facture: {
        numero: facture.numero,
        type: facture.type as FactureType,
        contenu,
        emise_le: facture.emise_le ?? new Date().toISOString(),
        net_a_payer_ttc: facture.net_a_payer_ttc,
        reference_devis: contenu.reference_devis ?? null,
      },
      artisan,
      client: { nom: clientData?.nom ?? "Client", adresse: clientData?.adresse },
      mentions,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }) as any
  );

  const prefix = facture.type === "avoir" ? "avoir" : "facture";
  return new Response(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${prefix}-${facture.numero}.pdf"`,
      "Cache-Control": "private, no-cache",
    },
  });
}
