import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ProfilForm } from "./_components/profil-form";
import { PageHeader } from "@/components/app/page-header";

export default async function ProfilPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("raison_sociale, siret, adresse_complete, telephone, email_pro, taux_horaire, marge_materiaux_pct, tva_default, acompte_pct, delai_paiement_jours, assurance_decennale, certifications, mediateur_nom, mediateur_url")
    .eq("id", user.id)
    .single();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="TON ENTREPRISE"
        title="Mon profil artisan"
        description="Les coordonnées, garanties et réglages qui apparaissent sur tes documents et calibrent les estimations."
      />

      <ProfilForm
        initial={{
          raison_sociale: profile?.raison_sociale ?? "",
          siret: profile?.siret ?? "",
          adresse_complete: profile?.adresse_complete ?? "",
          telephone: profile?.telephone ?? "",
          email_pro: profile?.email_pro ?? "",
          taux_horaire: profile?.taux_horaire ?? undefined,
          marge_materiaux_pct: profile?.marge_materiaux_pct ?? undefined,
          tva_default: (profile?.tva_default as 5.5 | 10 | 20 | undefined) ?? undefined,
          acompte_pct: profile?.acompte_pct ?? undefined,
          delai_paiement_jours: profile?.delai_paiement_jours ?? undefined,
          assurance_decennale: (profile?.assurance_decennale as { assureur?: string; numero_contrat?: string; validite?: string } | undefined) ?? undefined,
          certifications: (profile?.certifications as Array<{ type: string; numero?: string; organisme?: string }> | undefined) ?? [],
          mediateur_nom: profile?.mediateur_nom ?? "",
          mediateur_url: profile?.mediateur_url ?? "",
        }}
      />
    </div>
  );
}
