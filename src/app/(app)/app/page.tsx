import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { FileText, Users, Plus } from "lucide-react";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("raison_sociale")
    .eq("id", user!.id)
    .single();

  const prenom = profile?.raison_sociale?.split(" ")[0] || "artisan";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Bienvenue, {prenom} 👋
        </h1>
        <p className="mt-1 text-slate-500">
          Tu n&apos;as pas encore de devis. Crée-en un en 1 minute.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="border-slate-200">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2 text-slate-500">
              <FileText className="h-4 w-4" />
              <span className="text-sm font-medium">Devis</span>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-slate-900">0</p>
            <p className="text-xs text-slate-400 mt-1">Aucun devis créé</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2 text-slate-500">
              <Users className="h-4 w-4" />
              <span className="text-sm font-medium">Clients</span>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-slate-900">0</p>
            <p className="text-xs text-slate-400 mt-1">Aucun client enregistré</p>
          </CardContent>
        </Card>
      </div>

      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50">
          <FileText className="h-6 w-6 text-blue-600" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900">
          Crée ton premier devis
        </h2>
        <p className="mt-2 text-sm text-slate-500 max-w-sm mx-auto">
          Décris ton chantier et l&apos;IA génère un devis professionnel en moins d&apos;une
          minute.
        </p>
        <Link
          href="/app/devis/nouveau"
          className={cn(buttonVariants(), "mt-6 gap-2")}
        >
          <Plus className="h-4 w-4" />
          Nouveau devis
        </Link>
      </div>
    </div>
  );
}
