import { requireUser } from "@/lib/supabase/require-user";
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
import { fetchAllRows } from "@/lib/supabase/paginate";

const primaryActionClass =
  "bg-[var(--brand-signal)] text-white shadow-[0_10px_30px_rgba(244,122,42,0.22)] hover:bg-[#dc641c]";

/**
 * Cette page héberge une Server Action qui appelle le modèle : sa durée est
 * celle de la fonction serverless, pas celle du rendu.
 *
 * Sans déclaration, la plateforme applique son défaut — largement inférieur au
 * délai de l'appel IA — et coupe la fonction AVANT que le code ait pu rendre son
 * message d'erreur soigné. L'artisan reçoit alors une page d'erreur brute de la
 * plateforme, sur le geste central du produit.
 *
 * 60 s est le plafond garanti par tous les plans Vercel ; les délais applicatifs
 * de `AI_TIMEOUT_MS` sont calés dessous pour que l'échec vienne toujours du code,
 * qui sait quoi dire, et jamais de la plateforme, qui ne sait rien dire.
 */
export const maxDuration = 60;

export default async function CataloguePage() {
  const { supabase, user } = await requireUser();

  // Paginé : au-delà de 1000 prestations, l'API en renvoie 1000 sans le signaler
  // et l'artisan ne verrait plus — ni ne pourrait corriger — la fin de son propre
  // catalogue. `order("id")` fournit l'ordre total requis par la pagination.
  const [catalogueRead, { data: profile }] = await Promise.all([
    fetchAllRows<PrestationCatalogue>((from, to) =>
      supabase
        .from("prestations_catalogue")
        .select("*")
        .eq("artisan_id", user.id)
        .order("categorie")
        .order("nom")
        .order("id")
        .range(from, to)
    ),
    supabase
      .from("profiles")
      .select("taux_horaire, marge_materiaux_pct")
      .eq("id", user.id)
      .single(),
  ]);
  const prestations = catalogueRead.rows;
  const error = catalogueRead.error ?? (catalogueRead.truncated ? new Error("lecture partielle") : null);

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
              : `${prestations.length} prestation${prestations.length > 1 ? "s" : ""}${tauxHoraire ? ` · taux horaire : ${tauxHoraire} €/h` : ""}. L’IA s’appuie ici sur ta réalité terrain.`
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
          <p className="text-sm font-semibold text-[var(--brand-signal-texte)]">Taux horaire à renseigner</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Indique ton taux dans « Mon entreprise » pour calculer automatiquement la main-d’œuvre de chaque prestation.
          </p>
        </section>
      )}

      {etat === "error" ? (
        <LoadErrorState quoi="ton catalogue" />
      ) : (
        <PrestationsList
          prestations={prestations}
          tauxHoraire={tauxHoraire}
        />
      )}
    </div>
  );
}
