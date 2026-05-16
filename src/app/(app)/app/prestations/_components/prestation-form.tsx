"use client";

import { useTransition, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UNITES } from "@/types/devis";
import type { PrestationCatalogue } from "@/types/catalogue";
import { createPrestation, updatePrestation } from "../_actions/catalogue";

interface Props {
  prestation?: PrestationCatalogue;
  tauxHoraire?: number | null;
  onSuccess?: () => void;
}

export function PrestationForm({ prestation, tauxHoraire, onSuccess }: Props) {
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const isEdit = !!prestation;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = isEdit
        ? await updatePrestation(prestation.id, formData)
        : await createPrestation(formData);

      if (result.success) {
        toast.success(isEdit ? "Prestation mise à jour" : "Prestation créée");
        if (!isEdit) formRef.current?.reset();
        onSuccess?.();
      } else {
        toast.error(result.error);
      }
    });
  }

  // Calcul indicatif du prix MO
  const tempsDefault = prestation?.temps_minutes_par_unite?.toString() ?? "";

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2 space-y-1">
          <Label htmlFor="nom">Nom de la prestation *</Label>
          <Input id="nom" name="nom" defaultValue={prestation?.nom} placeholder="Ex: Pose placo BA13 — 1 face" required />
        </div>

        <div className="space-y-1">
          <Label htmlFor="categorie">Catégorie</Label>
          <Input id="categorie" name="categorie" defaultValue={prestation?.categorie ?? ""} placeholder="Ex: Cloison / Doublage" />
        </div>

        <div className="space-y-1">
          <Label htmlFor="unite">Unité *</Label>
          <Select name="unite" defaultValue={prestation?.unite ?? "m²"}>
            <SelectTrigger id="unite">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UNITES.map((u) => (
                <SelectItem key={u} value={u}>{u}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="temps_minutes_par_unite">
            Temps (min / unité)
            {tauxHoraire && <span className="text-muted-foreground text-xs ml-1">→ prix MO calculé auto</span>}
          </Label>
          <Input
            id="temps_minutes_par_unite"
            name="temps_minutes_par_unite"
            type="number"
            min="0"
            step="0.5"
            defaultValue={tempsDefault}
            placeholder="Ex: 45"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="prix_mo_unitaire_ht">Prix MO fixe (€HT / unité)</Label>
          <Input
            id="prix_mo_unitaire_ht"
            name="prix_mo_unitaire_ht"
            type="number"
            min="0"
            step="0.01"
            defaultValue={prestation?.prix_mo_unitaire_ht?.toString() ?? ""}
            placeholder={tauxHoraire && tempsDefault ? `≈ ${((tauxHoraire * Number(tempsDefault)) / 60).toFixed(2)}€` : "Laisser vide = calculé"}
          />
        </div>

        <div className="col-span-2 space-y-1">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" defaultValue={prestation?.description ?? ""} placeholder="Description détaillée pour le devis" rows={2} />
        </div>
      </div>

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Enregistrement..." : isEdit ? "Mettre à jour" : "Ajouter la prestation"}
      </Button>
    </form>
  );
}
