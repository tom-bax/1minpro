"use client";

import { useState, useRef, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MessageCircle, X, Send, Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DevisContenu } from "@/types/devis";
import type { ChatMessage, ChatResponse } from "@/app/api/chat/devis/[devisId]/route";
import { chatErrorMessage } from "@/lib/ai/chat/guards";

const QUICK_SUGGESTIONS = [
  "Baisse la main d'œuvre de 10%",
  "Passe la TVA à 10% — rénovation",
  "Ajoute une ligne de dépose",
  "Allonge la validité à 45 jours",
];

interface Props {
  devisId: string;
  devisActuel: DevisContenu;
  /**
   * Appelé après application d'une modification. Optionnel : une page serveur
   * (RSC) ne peut PAS passer de fonction à ce Client Component — dans ce cas on
   * l'omet et le composant rafraîchit lui-même la vue via router.refresh().
   */
  onDevisUpdated?: (devis: DevisContenu) => void;
}

interface ChatEntry {
  role: "user" | "assistant";
  content: string;
  proposedDevis?: DevisContenu;
  diff?: ChatResponse["diff"];
  applied?: boolean;
}

export function ChatPanel({ devisId, devisActuel, onDevisUpdated }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [pending, startTransition] = useTransition();
  const [pendingProposal, setPendingProposal] = useState<{ devis: DevisContenu; diff: ChatResponse["diff"]; msgIndex: number } | null>(null);
  const [, setCurrentDevis] = useState(devisActuel);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function buildHistory(): ChatMessage[] {
    return messages.map((m) => ({ role: m.role, content: m.content }));
  }

  async function sendMessage(text: string) {
    if (!text.trim()) return;
    const userMsg = text.trim();
    setInput("");

    setMessages((prev) => [...prev, { role: "user", content: userMsg }]);

    startTransition(async () => {
      try {
        const res = await fetch(`/api/chat/devis/${devisId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: userMsg, history: buildHistory() }),
        });
        const payload = await res.json().catch(() => null);

        // `res.ok` était ignoré : un 402 (quota atteint) ou un 429 (limite IA)
        // produisait une bulle d'assistant VIDE, et tous les messages du serveur
        // restaient invisibles. L'artisan voyait le chat « ne rien répondre ».
        if (!res.ok) {
          toast.error(chatErrorMessage(res.status, payload));
          return;
        }

        const data = payload as ChatResponse;
        const newEntry: ChatEntry = {
          role: "assistant",
          content: data.reply || "",
          proposedDevis: data.candidateDevis,
          diff: data.diff,
        };

        const newIdx = messages.length + 1;
        setMessages((prev) => [...prev, newEntry]);

        if (data.candidateDevis && data.diff?.hasChanges) {
          setPendingProposal({ devis: data.candidateDevis, diff: data.diff, msgIndex: newIdx });
        }
      } catch {
        toast.error("Erreur de communication avec l'IA");
      }
    });
  }

  async function applyProposal() {
    if (!pendingProposal) return;

    startTransition(async () => {
      // Ni `try`, ni `res.ok`, ni branche « échec » auparavant : quand
      // l'enregistrement ne passait pas, l'artisan cliquait « Appliquer » et il
      // ne se passait RIEN — pas de message, la proposition restait en attente.
      let res: Response;
      let payload: unknown;
      try {
        res = await fetch(`/api/chat/devis/${devisId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: "[APPLY]",
            history: buildHistory(),
            apply: true,
          }),
        });
        payload = await res.json().catch(() => null);
      } catch {
        toast.error("Connexion perdue. Ton devis est inchangé — réessaie dans un moment.");
        return;
      }

      if (!res.ok) {
        toast.error(chatErrorMessage(res.status, payload));
        return;
      }

      const data = payload as ChatResponse;

      if (data.applied) {
        setCurrentDevis(pendingProposal.devis);
        // Parent contrôlé (page cliente) → callback ; sinon (page serveur RSC,
        // aucune fonction passée) → on rafraîchit la vue serveur nous-mêmes.
        if (onDevisUpdated) {
          onDevisUpdated(pendingProposal.devis);
        } else {
          router.refresh();
        }
        setMessages((prev) =>
          prev.map((m, i) => (i === pendingProposal.msgIndex ? { ...m, applied: true } : m))
        );
        setPendingProposal(null);
        toast.success(`Modification appliquée${data.versionNum ? ` (v${data.versionNum})` : ""}`);
      } else {
        // Réponse « réussie » mais rien d'appliqué : le dire plutôt que de
        // laisser l'artisan devant un bouton qui semble ne pas répondre.
        toast.error("La modification n'a pas été enregistrée. Ton devis est inchangé.");
      }
    });
  }

  return (
    <>
      {/* Bouton flottant */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg hover:bg-primary/90 transition-colors"
        >
          <MessageCircle className="h-4 w-4" />
          Modifier avec l’IA
        </button>
      )}

      {/* Panneau latéral */}
      {open && (
        <div className="fixed right-0 top-0 bottom-0 z-50 flex w-[420px] flex-col border-l bg-card shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-primary" />
              <span className="font-semibold text-sm">Assistant IA</span>
              <Badge variant="outline" className="text-xs">plaquiste-v1</Badge>
            </div>
            <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center text-muted-foreground text-sm py-8">
                <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p>Dis-moi ce que tu veux modifier sur ce devis.</p>
                <p className="text-xs mt-1">Je proposerai un aperçu avant d’appliquer.</p>
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3 py-2 text-sm",
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground rounded-tr-sm"
                      : "bg-muted rounded-tl-sm"
                  )}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {/* Aperçu diff */}
                  {msg.diff?.hasChanges && !msg.applied && (
                    <div className="mt-2 rounded-lg border bg-card text-foreground text-xs overflow-hidden">
                      <div className="bg-amber-50 border-b px-2 py-1 font-medium text-amber-800">Modifications proposées</div>
                      <div className="divide-y max-h-48 overflow-y-auto">
                        {msg.diff.lignes.filter((l) => l.type !== "unchanged").map((l, j) => (
                          <div key={j} className={cn("px-2 py-1 flex items-start gap-1", l.type === "added" ? "bg-green-50" : l.type === "removed" ? "bg-red-50" : "bg-primary/10")}>
                            <span className={cn("font-mono font-bold shrink-0", l.type === "added" ? "text-green-700" : l.type === "removed" ? "text-red-700" : "text-primary")}>
                              {l.type === "added" ? "+" : l.type === "removed" ? "−" : "~"}
                            </span>
                            <span className="truncate">{(l.after ?? l.before)?.description}</span>
                          </div>
                        ))}
                      </div>
                      <div className="px-2 py-1 flex justify-between text-xs bg-card font-mono">
                        <span className="text-muted-foreground">{msg.diff.totalHTBefore.toFixed(2)} €HT</span>
                        <span className="font-semibold">{msg.diff.totalHTAfter.toFixed(2)} €HT</span>
                      </div>
                    </div>
                  )}

                  {msg.applied && (
                    <div className="mt-1 flex items-center gap-1 text-xs text-green-600">
                      <Check className="h-3 w-3" />
                      Appliqué
                    </div>
                  )}
                </div>
              </div>
            ))}

            {pending && (
              <div className="flex justify-start">
                <div className="bg-muted rounded-2xl rounded-tl-sm px-3 py-2">
                  <div className="flex gap-1 items-center text-xs text-muted-foreground">
                    <RefreshCw className="h-3 w-3 animate-spin" />
                    Analyse en cours…
                  </div>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Proposition à appliquer */}
          {pendingProposal && (
            <div className="border-t bg-amber-50 px-4 py-2 flex items-center justify-between gap-2">
              <span className="text-xs text-amber-800 font-medium">Modification prête à appliquer</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPendingProposal(null)}>
                  Refuser
                </Button>
                <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700" onClick={applyProposal} disabled={pending}>
                  <Check className="h-3 w-3 mr-1" />
                  Appliquer
                </Button>
              </div>
            </div>
          )}

          {/* Suggestions rapides */}
          {messages.length === 0 && (
            <div className="px-4 pb-2 flex flex-wrap gap-1">
              {QUICK_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => sendMessage(s)}
                  className="text-xs bg-secondary hover:bg-secondary rounded-full px-2 py-1 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="border-t px-4 py-3 flex gap-2">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage(input);
                }
              }}
              placeholder="Ex: rajoute 15 m² de placo BA13..."
              rows={2}
              className="resize-none text-sm"
              disabled={pending}
            />
            <Button
              size="icon"
              onClick={() => sendMessage(input)}
              disabled={pending || !input.trim()}
              className="shrink-0 self-end"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
