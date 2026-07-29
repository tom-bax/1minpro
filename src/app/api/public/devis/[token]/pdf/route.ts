import { NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { isShareValid } from "@/lib/devis/share";
import { pdfBlockedResponse } from "@/lib/devis/pdf-blocked-page";
import { DevisPDF } from "@/components/pdf/DevisPDF";
import type { DevisContenu } from "@/types/devis";
import type { ArtisanInfo } from "@/components/pdf/DevisPDF";

/**
 * Génération PDF publique d'un devis partagé, accessible sans authentification
 * via le `share_token`. Borné par la validité du lien (expiration).
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const admin = createAdminClient();

  const { data: devis, error } = await admin
    .from("devis")
    .select("id, numero, contenu, created_at, updated_at, share_expires_at, artisan_id, client_id")
    .eq("share_token", token)
    .single();

  if (error || !devis) {
    return Response.json({ error: "Devis introuvable" }, { status: 404 });
  }
  if (!isShareValid(devis.share_expires_at)) {
    return Response.json({ error: "Lien expiré" }, { status: 410 });
  }

  // Cache conditionnel : le PDF ne change que si le devis change. On évite le
  // re-render coûteux (renderToBuffer) quand le client a déjà la bonne version.
  const etag = `"devis-${devis.id}-${devis.updated_at ?? devis.created_at}"`;
  if (req.headers.get("if-none-match") === etag) {
    return new Response(null, {
      status: 304,
      headers: { ETag: etag, "Cache-Control": "private, max-age=0, must-revalidate" },
    });
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("raison_sociale, siret, adresse_complete, telephone, email_pro, assurance_decennale, certifications, mediateur_nom, mediateur_url, acompte_pct, delai_paiement_jours")
    .eq("id", devis.artisan_id)
    .single();

  const clientData = devis.client_id
    ? (await admin.from("clients").select("nom, email, telephone, adresse").eq("id", devis.client_id).single()).data
    : null;

  // Le SIRET identifie l'entreprise qui s'engage : sans lui, le devis n'est pas
  // conforme. Le remplacer par « — » produisait un document que le client
  // téléchargeait, gardait, et pouvait opposer — alors que le même PDF est
  // refusé à l'artisan. On ne fabrique pas un document faux : on explique.
  // (L'envoi est désormais bloqué en amont — ce cas ne concerne plus que les
  // liens partagés avant ce garde-fou, ou un profil vidé après coup.)
  if (!profile?.siret?.trim()) {
    return pdfBlockedResponse({
      titre: "Devis momentanément indisponible",
      message:
        "Ce devis ne peut pas être édité en PDF pour le moment : une mention obligatoire manque du côté de l'artisan. Contactez-le, il pourra vous le renvoyer complet.",
      lien: null,
    });
  }

  const artisan: ArtisanInfo = {
    raison_sociale: profile.raison_sociale ?? "Artisan",
    siret: profile.siret,
    adresse_complete: profile?.adresse_complete,
    telephone: profile?.telephone,
    email_pro: profile?.email_pro,
    assurance_decennale: profile?.assurance_decennale as ArtisanInfo["assurance_decennale"],
    certifications: profile?.certifications as ArtisanInfo["certifications"],
    mediateur_nom: profile?.mediateur_nom,
    mediateur_url: profile?.mediateur_url,
    acompte_pct: profile?.acompte_pct,
    delai_paiement_jours: profile?.delai_paiement_jours,
  };

  const client = {
    nom: clientData?.nom ?? "Client",
    email: clientData?.email,
    telephone: clientData?.telephone,
    adresse: clientData?.adresse,
  };

  const pdfBuffer = await renderToBuffer(
    createElement(DevisPDF, {
      devis: {
        numero: devis.numero,
        contenu: devis.contenu as unknown as DevisContenu,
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
      "Content-Disposition": `inline; filename="devis-${devis.numero}.pdf"`,
      // Contenu privé (données client/artisan) : jamais mis en cache partagé.
      // Le navigateur revalide via l'ETag → 304 si inchangé, sans re-render.
      "Cache-Control": "private, max-age=0, must-revalidate",
      ETag: etag,
    },
  });
}
