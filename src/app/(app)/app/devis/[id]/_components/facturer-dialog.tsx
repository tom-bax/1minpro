"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ReceiptText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { emettreFacture } from "@/app/(app)/app/factures/_actions/emit";

interface Props {
  devisId: string;
  numero: string;
  /** Pourcentage d'acompte par défaut (profil artisan). */
  defaultAcomptePct?: number | null;
}

type Mode = "acompte" | "solde";

export function FacturerDialog({ devisId, numero, defaultAcomptePct }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("acompte");
  const [pct, setPct] = useState(defaultAcomptePct ?? 30);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const result = await emettreFacture({
      devisId,
      type: mode,
      acomptePct: mode === "acompte" ? pct : undefined,
    });
    setLoading(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(`Facture ${result.numero} émise ✅`);
    setOpen(false);
    router.push("/app/factures");
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
      >
        <ReceiptText className="h-4 w-4" />
        Facturer
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Facturer le devis {numero}</DialogTitle>
            <DialogDescription>
              Émets une facture d&apos;acompte ou de solde. Le numéro est attribué automatiquement
              (séquence légale) et la facture devient définitive.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode("acompte")}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  mode === "acompte"
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                Acompte
              </button>
              <button
                type="button"
                onClick={() => setMode("solde")}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  mode === "solde"
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                Solde
              </button>
            </div>

            {mode === "acompte" ? (
              <div className="space-y-1.5">
                <Label htmlFor="acompte-pct">Pourcentage d&apos;acompte</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="acompte-pct"
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={pct}
                    onChange={(e) => setPct(Number(e.target.value))}
                    className="w-24"
                  />
                  <span className="text-sm text-muted-foreground">% du montant TTC du devis</span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                La facture de solde reprend l&apos;intégralité du devis et déduit automatiquement les
                acomptes déjà facturés (net à payer).
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? "Émission…" : "Émettre la facture"}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
