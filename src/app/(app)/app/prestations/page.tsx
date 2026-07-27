import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PrestationsList } from "./_components/prestations-list";
import { PrestationForm } from "./_components/prestation-form";
import { ImportPrestations } from "./_components/import-prestations";
import type { PrestationCatalogue } from "@/types/catalogue";
import { PageHeader } from "@/components/app/page-header";
import { LoadErrorState } from "@/components/app/load-error-state";
import { listState, reportLoadError } from "@/lib/list-state";

const primaryActionClass =
  "bg-[var(--brand-signal)] text-white shadow-[0_10px_30px_rgba(244,122,42,0.22)] hover:bg-[#dc641c]";

export default async function CataloguePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: prestations, error }, { data: profile }] = await Promise.all([
    supabase
      .from("prestations_catalogue")
      .select("*")
      .eq("artisan_id", user.id)
      .order("categorie")
      .order("nom"),
    supabase
      .from("profiles")
      .select("taux_horaire, marge_materiaux_pct")
      .eq("id", user.id)
      .single(),
  ]);

  const tauxHoraire = profile?.taux_horaire ?? null;

  // Le cas le plus dangereux de la confusion « erreur = vide ». Annoncer
  // « Catalogue vide » à un artisan dont la grille tarifaire est intacte
  // l'invite à la RÉIMPORTER — c'est-à-dire à la dupliquer entièrement, avec
  // des prix en double que l'IA utilisera ensuite. On coupe court : ni compteur
  // à zéro, ni import mis en avant, ni liste vide tant qu'on n'a pas lu.
  const etat = listState(error, prestations);
  if (etat === "error") reportLoadError("catalogue_prestations", error);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Dialog>
        <PageHeader
          eyebrow="TES PRIX"
          title="Catalogue de prestations"
          description={
            etat === "error"
              ? `${tauxHoraire ? `Taux horaire : ${tauxHoraire} €/h. ` : ""}L’IA s’appuie ici sur ta réalité terrain.`
              : `${prestations?.length ?? 0} prestation${(prestations?.length ?? 0) > 1 ? "s" : ""}${tauxHoraire ? ` · taux horaire : ${tauxHoraire} €/h` : ""}. L’IA s’appuie ici sur ta réalité terrain.`
          }
          action={(
            <DialogTrigger>
              <span className={cn(buttonVariants(), primaryActionClass)}>
                <Plus className="mr-2 h-4 w-4" />
                Nouvelle prestation
              </span>
            </DialogTrigger>
          )}
        />
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajouter une prestation</DialogTitle>
          </DialogHeader>
          <PrestationForm tauxHoraire={tauxHoraire} />
        </DialogContent>
      </Dialog>

      {etat !== "error" && <ImportPrestations emphasize={etat === "empty"} />}

      {!tauxHoraire && (
        <section className="rounded-sm border border-[var(--brand-signal)]/45 bg-[var(--brand-signal)]/[0.06] px-5 py-4">
          <p className="text-sm font-semibold text-[var(--brand-signal)]">Taux horaire à renseigner</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Indique ton taux dans « Mon entreprise » pour calculer automatiquement la main-d’œuvre de chaque prestation.
          </p>
        </section>
      )}

      {etat === "error" ? (
        <LoadErrorState quoi="ton catalogue" />
      ) : (
        <PrestationsList
          prestations={(prestations as PrestationCatalogue[]) ?? []}
          tauxHoraire={tauxHoraire}
        />
      )}
    </div>
  );
}
