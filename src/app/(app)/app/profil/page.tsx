import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ProfilForm } from "./_components/profil-form";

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
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Mon profil artisan</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Ces informations apparaissent sur tes devis et calibrent le moteur IA.
        </p>
      </div>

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
