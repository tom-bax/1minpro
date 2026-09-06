"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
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
import { respondToDevis } from "../_actions/respond";
import { trackConversion } from "@/lib/analytics";

interface Props {
  token: string;
}

type Phase = "idle" | "accepting" | "refusing";

export function DevisPublicActions({ token }: Props) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [showSign, setShowSign] = useState(false);
  const [showRefuseConfirm, setShowRefuseConfirm] = useState(false);
  const [signature, setSignature] = useState("");
  const [loading, setLoading] = useState(false);

  async function accept() {
    if (signature.trim().length < 2) {
      toast.error("Indiquez votre nom complet pour signer.");
      return;
    }
    setLoading(true);
    setPhase("accepting");
    const res = await respondToDevis({ token, action: "accept", signature: signature.trim() });
    setLoading(false);
    setPhase("idle");
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    trackConversion("devis_accepted");
    toast.success("Devis accepté — merci !");
    router.refresh();
  }

  async function refuse() {
    setShowRefuseConfirm(false);
    setLoading(true);
    setPhase("refusing");
    const res = await respondToDevis({ token, action: "refuse" });
    setLoading(false);
    setPhase("idle");
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success("Votre refus a bien été enregistré.");
    router.refresh();
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="text-base font-semibold text-foreground">Votre décision</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Acceptez le devis en ligne (valeur d&apos;engagement « Bon pour accord ») ou refusez-le.
      </p>

      {/* `green-700`, pas `green-600` : mesuré à 3,21:1 en blanc sur #00a63e,
          sous le minimum de 4,5:1 (WCAG 1.4.3 AA). C'est le bouton par lequel
          le client de l'artisan s'engage, lu au téléphone et souvent dehors —
          l'endroit du produit où un texte pâle coûte le plus cher. Le vert
          foncé rend 4,9:1 sans rien changer d'autre à la page. */}
      {!showSign ? (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => setShowSign(true)}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-800"
          >
            <CheckCircle2 className="h-4 w-4" />
            Accepter le devis
          </button>
          <button
            type="button"
            onClick={() => setShowRefuseConfirm(true)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-card disabled:opacity-50"
          >
            {phase === "refusing" ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
            Refuser
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="sign" className="text-sm font-medium text-foreground">
              Nom et prénom (signature)
            </label>
            <input
              id="sign"
              type="text"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="Jean Dupont"
              autoComplete="name"
              className="w-full rounded-lg border border-border px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
            />
            <p className="text-xs text-muted-foreground">
              En signant, vous acceptez le devis et ses conditions — équivaut à la mention manuscrite « Bon pour accord ».
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={accept}
              disabled={loading}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-800 disabled:opacity-50"
            >
              {phase === "accepting" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Confirmer &amp; signer
            </button>
            <button
              type="button"
              onClick={() => setShowSign(false)}
              disabled={loading}
              className="rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-card disabled:opacity-50"
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      <AlertDialog open={showRefuseConfirm} onOpenChange={setShowRefuseConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Refuser ce devis ?</AlertDialogTitle>
            <AlertDialogDescription>Cette action est définitive.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={refuse}>
              Confirmer le refus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
