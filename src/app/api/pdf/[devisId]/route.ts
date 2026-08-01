import { NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { createClient } from "@/lib/supabase/server";
import { DevisPDF } from "@/components/pdf/DevisPDF";
import type { DevisContenu } from "@/types/devis";
import type { ArtisanInfo } from "@/components/pdf/DevisPDF";
import { assessPdfReadiness } from "@/lib/devis/pdf-readiness";
import { pdfBlockedResponse } from "@/lib/devis/pdf-blocked-page";
import { decideProfil, PROFIL_INDISPONIBLE } from "@/lib/profil/lecture";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ devisId: string }> }
) {
  const { devisId } = await params;
  const supabase = await createClient();

  // Auth
  const { data: { user } } = await supabase.auth.getUser();
  // Cette route est ouverte par un LIEN du navigateur : un JSON d'erreur
  // s'afficherait tel quel dans l'onglet de l'artisan. On rend la même page
  // brandée que les autres blocages PDF.
  if (!user) {
    return pdfBlockedResponse({
      titre: "Ta session a expiré",
      message: "Reconnecte-toi pour ouvrir ce devis en PDF — rien n'est perdu.",
      lien: { href: "/login", label: "Me reconnecter" },
    });
  }

  // Récupérer le devis (RLS garantit que l'artisan ne voit que les siens)
  const { data: devis, error: devisErr } = await supabase
    .from("devis")
    .select("id, numero, contenu, created_at, artisan_id, client_id")
    .eq("id", devisId)
    // `.single()` rend une erreur quand il n'y a AUCUNE ligne : « devis
    // supprimé » et « base injoignable » devenaient indiscernables, et on
    // annonçait une suppression qui n'avait pas eu lieu.
    .maybeSingle();

  if (devisErr) {
    return pdfBlockedResponse({
      titre: "Devis momentanément indisponible",
      message: "Ton devis n'a pas pu être chargé. Il n'a pas bougé — réessaie dans un moment.",
      lien: { href: `/app/devis/${devisId}`, label: "Revenir au devis" },
    });
  }
  if (!devis) {
    return pdfBlockedResponse({
      titre: "Ce devis est introuvable",
      message: "Il a peut-être été supprimé. Reviens à ta liste de devis pour vérifier.",
      lien: { href: "/app/devis", label: "Voir mes devis" },
    });
  }

  // Récupérer profil artisan
  const profilRead = await supabase
    .from("profiles")
    .select("raison_sociale, siret, adresse_complete, telephone, email_pro, assurance_decennale, certifications, mediateur_nom, mediateur_url, acompte_pct, delai_paiement_jours")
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

  // Garde-fou : le SIRET bloque (mention identifiant l'entreprise, obligatoire).
  // Message centralisé + testé dans lib/devis/pdf-readiness. Le check inline
  // conserve le narrowing TS de `profile` pour la suite.
  if (!profile?.siret) {
    // Page lisible, pas du JSON : ce lien est suivi par le navigateur, un corps
    // JSON finissait enregistré tel quel dans les téléchargements de l'artisan.
    return pdfBlockedResponse();
  }
  // Les autres mentions légales manquantes (décennale, médiateur, adresse…)
  // n'empêchent pas la génération mais sont signalées pour observabilité.
  const readiness = assessPdfReadiness(profile);
  if (readiness.ok && readiness.warnings.length > 0) {
    console.warn(
      `[pdf] devis=${devisId} mentions légales incomplètes: ${readiness.warnings.join(", ")}`
    );
  }

  // Récupérer client (si lié)
  // Un client qu'on n'a pas pu LIRE n'est pas un devis sans client. Avec
  // `.data` seul, l'échec de lecture produisait un document légal adressé à
  // « Client », sans adresse — envoyé au vrai client. On ne génère pas.
  const clientRead = devis.client_id
    ? await supabase.from("clients").select("nom, email, telephone, adresse").eq("id", devis.client_id).maybeSingle()
    : null;
  if (clientRead?.error) {
    return pdfBlockedResponse({
      titre: "Coordonnées client indisponibles",
      message:
        "Les coordonnées de ton client n'ont pas pu être chargées. Un devis doit porter le nom de son destinataire — réessaie dans un moment.",
      lien: { href: `/app/devis/${devisId}`, label: "Revenir au devis" },
    });
  }
  const clientData = clientRead?.data ?? null;

  const artisan: ArtisanInfo = {
    raison_sociale: profile.raison_sociale ?? "Artisan",
    siret: profile.siret,
    adresse_complete: profile.adresse_complete,
    telephone: profile.telephone,
    email_pro: profile.email_pro,
    assurance_decennale: profile.assurance_decennale as ArtisanInfo["assurance_decennale"],
    certifications: profile.certifications as ArtisanInfo["certifications"],
    mediateur_nom: profile.mediateur_nom,
    mediateur_url: profile.mediateur_url,
    acompte_pct: profile.acompte_pct,
    delai_paiement_jours: profile.delai_paiement_jours,
  };

  const client = {
    nom: clientData?.nom ?? "Client",
    email: clientData?.email,
    telephone: clientData?.telephone,
    adresse: clientData?.adresse,
  };

  // Générer le PDF
  const pdfBuffer = await renderToBuffer(
    createElement(DevisPDF, {
      devis: {
        numero: devis.numero,
        contenu: devis.contenu as DevisContenu,
        created_at: devis.created_at,
      },
      artisan,
      client,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }) as any
  );

  return new Response(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="devis-${devis.numero}.pdf"`,
      "Cache-Control": "private, no-cache",
    },
  });
}
