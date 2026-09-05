"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Undo2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { creerAvoir } from "@/app/(app)/app/factures/_actions/emit";

/**
 * Corriger une facture — le seul geste légal quand elle est erronée.
 *
 * POURQUOI CE COMPOSANT EXISTE. `creerAvoir` était écrit, testé et complet…
 * mais **aucune interface ne l'appelait**. Une facture est définitive : la loi
 * interdit de la supprimer ou de la modifier, l'unique correction est un avoir.
 * L'artisan qui s'était trompé de montant n'avait donc, dans le produit, aucun
 * moyen de se rattraper — sur un registre comptable, c'est une impasse.
 *
 * Le bouton n'apparaît que sur une facture ÉMISE ou PAYÉE : un brouillon n'a
 * pas d'existence comptable à annuler, et on n'annule pas un avoir par un avoir.
 */

interface Props {
  factureId: string;
  numero: string;
}

export function AvoirDialog({ factureId, numero }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [motif, setMotif] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const result = await creerAvoir({ factureId, motif: motif.trim() || undefined });
    setLoading(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(`Avoir ${result.numero} émis — la facture ${numero} est annulée`);
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground"
      >
        <Undo2 className="h-3.5 w-3.5" />
        Corriger
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Corriger la facture {numero}</DialogTitle>
            <DialogDescription>
              Une facture émise ne peut être ni supprimée ni modifiée. On émet un avoir : il
              reprend les montants de la facture pour les annuler, et reçoit son propre numéro de
              séquence. La facture {numero} passe alors en « annulée ». Tu pourras ensuite en
              émettre une nouvelle, correcte.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="motif">Motif (facultatif)</Label>
              <Textarea
                id="motif"
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                maxLength={300}
                rows={3}
                placeholder="Erreur de quantité sur la ligne cloisons"
              />
              <p className="text-xs text-muted-foreground">
                Il figure sur l&apos;avoir : c&apos;est ce que ton client lira pour comprendre la
                correction.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? "Émission…" : "Émettre l'avoir"}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
