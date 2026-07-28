import { NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { createClient } from "@/lib/supabase/server";
import { DevisPDF } from "@/components/pdf/DevisPDF";
import type { DevisContenu } from "@/types/devis";
import type { ArtisanInfo } from "@/components/pdf/DevisPDF";
import { assessPdfReadiness } from "@/lib/devis/pdf-readiness";
import { pdfBlockedResponse } from "@/lib/devis/pdf-blocked-page";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ devisId: string }> }
) {
  const { devisId } = await params;
  const supabase = await createClient();

  // Auth
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Non authentifié" }, { status: 401 });

  // Récupérer le devis (RLS garantit que l'artisan ne voit que les siens)
  const { data: devis, error: devisErr } = await supabase
    .from("devis")
    .select("id, numero, contenu, created_at, artisan_id, client_id")
    .eq("id", devisId)
    .single();

  if (devisErr || !devis) return Response.json({ error: "Devis introuvable" }, { status: 404 });

  // Récupérer profil artisan
  const { data: profile } = await supabase
    .from("profiles")
    .select("raison_sociale, siret, adresse_complete, telephone, email_pro, assurance_decennale, certifications, mediateur_nom, mediateur_url, acompte_pct, delai_paiement_jours")
    .eq("id", user.id)
    .single();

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
  const clientData = devis.client_id
    ? (await supabase.from("clients").select("nom, email, telephone, adresse").eq("id", devis.client_id).single()).data
    : null;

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
