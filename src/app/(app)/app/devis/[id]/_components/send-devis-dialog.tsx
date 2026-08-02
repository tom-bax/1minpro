"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Send, Copy, Check, Link as LinkIcon, Unlink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { shareDevis, revoquerPartage } from "../_actions/share";
import { trackConversion } from "@/lib/analytics";

interface Props {
  devisId: string;
  numero: string;
  defaultEmail?: string | null;
  artisanNom?: string | null;
  /** Lien déjà existant si le devis a déjà été partagé. */
  existingShareUrl?: string | null;
}

export function SendDevisDialog({ devisId, numero, defaultEmail, existingShareUrl }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(existingShareUrl ?? null);
  const [copied, setCopied] = useState(false);
  const [revoquant, setRevoquant] = useState(false);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const result = await shareDevis({ devisId, email, message: message || undefined });
    setLoading(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    setShareUrl(result.shareUrl);
    trackConversion("devis_sent", { by_email: result.emailSent === true });
    if (result.emailSkipped) {
      // Couvre les deux cas : envoi non configuré, ou échec côté fournisseur.
      // Dans les deux cas le lien existe — c'est ça, l'action utile.
      toast.success("Lien de partage créé. L'email n'a pas pu être envoyé automatiquement — copie le lien ci-dessous pour l'envoyer toi-même.");
    } else if (result.emailSent) {
      toast.success(`Devis envoyé à ${email} ✉️`);
    }
    router.refresh();
  }

  async function couperLien() {
    setRevoquant(true);
    const res = await revoquerPartage({ devisId });
    setRevoquant(false);
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    // Le lien disparaît de l'écran EN MÊME TEMPS qu'il cesse de fonctionner :
    // laisser une URL affichée après l'avoir coupée invite à la renvoyer.
    setShareUrl(null);
    toast.success("Lien coupé. Le devis n'est plus consultable en ligne — un nouvel envoi créera un autre lien.");
    router.refresh();
  }

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Lien copié");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Impossible de copier le lien");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
      >
        <Send className="h-4 w-4" />
        Envoyer au client
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Envoyer le devis {numero}</DialogTitle>
            <DialogDescription>
              Le client recevra un lien sécurisé pour consulter, accepter ou refuser le devis en ligne.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSend} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="share-email">Email du client</Label>
              <Input
                id="share-email"
                type="email"
                required
                placeholder="client@exemple.fr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="share-message">Message (optionnel)</Label>
              <Textarea
                id="share-message"
                placeholder="Bonjour, voici le devis pour vos travaux comme convenu…"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                maxLength={1000}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? "Envoi…" : "Envoyer le devis"}
            </button>
          </form>

          {shareUrl && (
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <LinkIcon className="h-3.5 w-3.5" />
                Lien public
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded bg-card px-2 py-1.5 text-xs text-muted-foreground ring-1 ring-border">
                  {shareUrl}
                </code>
                <button
                  type="button"
                  onClick={copyLink}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  aria-label="Copier le lien"
                >
                  {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={couperLien}
                disabled={revoquant}
                className="mt-2.5 inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-destructive hover:underline disabled:opacity-60"
              >
                <Unlink className="h-3.5 w-3.5" />
                {revoquant ? "Coupure…" : "Couper ce lien"}
              </button>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Utile si tu t&apos;es trompé de destinataire : le devis cesse
                d&apos;être consultable en ligne, et personne ne peut plus l&apos;accepter.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
