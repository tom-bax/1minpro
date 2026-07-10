import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PrestationsList } from "./_components/prestations-list";
import { PrestationForm } from "./_components/prestation-form";
import { ImportPrestations } from "./_components/import-prestations";
import type { PrestationCatalogue } from "@/types/catalogue";

export default async function CataloguePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: prestations }, { data: profile }] = await Promise.all([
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

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Catalogue de prestations</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {prestations?.length ?? 0} prestation{(prestations?.length ?? 0) > 1 ? "s" : ""}
            {tauxHoraire && ` · Taux horaire : ${tauxHoraire}€/h`}
          </p>
        </div>
        <Dialog>
          <DialogTrigger>
            <span className={cn(buttonVariants())}>
              <Plus className="h-4 w-4 mr-2" />
              Nouvelle prestation
            </span>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ajouter une prestation</DialogTitle>
            </DialogHeader>
            <PrestationForm tauxHoraire={tauxHoraire} />
          </DialogContent>
        </Dialog>
      </div>

      <ImportPrestations emphasize={(prestations?.length ?? 0) === 0} />

      {!tauxHoraire && (
        <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-amber-800 dark:text-amber-200">Taux horaire non renseigné</CardTitle>
          </CardHeader>
          <CardContent>
            <CardDescription className="text-amber-700 dark:text-amber-300 text-xs">
              Le prix MO ne peut pas être calculé automatiquement. Lance le script seed avec les données artisan ou renseigne le taux horaire dans ton profil.
            </CardDescription>
          </CardContent>
        </Card>
      )}

      <PrestationsList
        prestations={(prestations as PrestationCatalogue[]) ?? []}
        tauxHoraire={tauxHoraire}
      />
    </div>
  );
}
