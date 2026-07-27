"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { PrestationCatalogue } from "@/types/catalogue";
import { togglePrestationActif, deletePrestation } from "../_actions/catalogue";
import { PrestationForm } from "./prestation-form";

interface Props {
  prestations: PrestationCatalogue[];
  tauxHoraire?: number | null;
}

function prixMoCalc(p: PrestationCatalogue, tauxHoraire?: number | null): string {
  if (p.prix_mo_unitaire_ht != null) return `${p.prix_mo_unitaire_ht.toFixed(2)} €`;
  if (p.temps_minutes_par_unite && tauxHoraire) {
    return `≈ ${((tauxHoraire * p.temps_minutes_par_unite) / 60).toFixed(2)} €`;
  }
  return "—";
}

export function PrestationsList({ prestations, tauxHoraire }: Props) {
  const [pending, startTransition] = useTransition();
  const [editTarget, setEditTarget] = useState<PrestationCatalogue | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PrestationCatalogue | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const byCategorie = prestations.reduce<Record<string, PrestationCatalogue[]>>((acc, p) => {
    const cat = p.categorie ?? "Divers";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(p);
    return acc;
  }, {});

  function handleToggle(id: string, actif: boolean) {
    startTransition(async () => {
      const res = await togglePrestationActif(id, actif);
      if (!res.success) toast.error(res.error);
    });
  }

  function handleDelete(target: PrestationCatalogue) {
    setDeleteTarget(null);
    startTransition(async () => {
      const res = await deletePrestation(target.id);
      if (res.success) toast.success("Prestation supprimée");
      else toast.error(res.error);
    });
  }

  if (prestations.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p className="text-lg font-medium">Catalogue vide</p>
        <p className="text-sm mt-1">Colle ta grille tarifaire dans l’import express ci-dessus, ou ajoute ta première prestation à la main. C’est ce qui permet à l’IA de chiffrer sur tes prix.</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {Object.entries(byCategorie).map(([categorie, items]) => (
          <div key={categorie}>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">{categorie}</h3>
            <div className="border rounded-lg overflow-hidden divide-y">
              {items.map((p) => (
                <div key={p.id} className={p.actif ? "" : "opacity-50"}>
                  <div className="flex items-center gap-3 px-4 py-3">
                    <Switch
                      checked={p.actif}
                      onCheckedChange={(v) => handleToggle(p.id, v)}
                      disabled={pending}
                      aria-label={p.actif ? "Désactiver" : "Activer"}
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm truncate">{p.nom}</span>
                        <Badge variant="outline" className="text-xs shrink-0">{p.unite}</Badge>
                      </div>
                      {p.description && (
                        <p className="text-xs text-muted-foreground truncate">{p.description}</p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-mono font-medium">{prixMoCalc(p, tauxHoraire)}<span className="text-xs text-muted-foreground">/{p.unite}</span></div>
                      {p.temps_minutes_par_unite && (
                        <div className="text-xs text-muted-foreground">{p.temps_minutes_par_unite} min/{p.unite}</div>
                      )}
                    </div>

                    <div className="flex gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => setExpanded(expanded === p.id ? null : p.id)}
                        aria-label="Détails"
                      >
                        {expanded === p.id ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditTarget(p)} aria-label="Modifier">
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(p)} disabled={pending} aria-label="Supprimer">
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {expanded === p.id && p.materiaux_associes.length > 0 && (
                    <div className="px-4 pb-3 bg-muted/30">
                      <p className="text-xs font-medium text-muted-foreground mb-1">Matériaux associés :</p>
                      <div className="flex flex-wrap gap-1">
                        {p.materiaux_associes.map((m, i) => (
                          <Badge key={i} variant="secondary" className="text-xs">
                            {m.nom} × {m.quantite_par_unite}/{p.unite}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!editTarget} onOpenChange={(o) => !o && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier la prestation</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <PrestationForm
              prestation={editTarget}
              tauxHoraire={tauxHoraire}
              onSuccess={() => setEditTarget(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer «&nbsp;{deleteTarget?.nom}&nbsp;» ?</AlertDialogTitle>
            <AlertDialogDescription>Cette action est irréversible.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => deleteTarget && handleDelete(deleteTarget)}
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
