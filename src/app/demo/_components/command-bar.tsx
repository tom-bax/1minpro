"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { DevisContenu } from "@/types/devis";
import { chatEditDemoDevis } from "@/app/demo/_actions/chat";
import type { ChatMessage } from "@/lib/demo/chat";
import { useSpeech } from "./use-speech";

export interface EditHighlight {
  added: number[];
  modified: number[];
}

const SUGGESTIONS = [
  "Enlève la dernière ligne",
  "Remise de 10 %",
  "Ajoute la pose",
  "Passe en TVA 20",
];

/** Compare deux contenus et renvoie les index (dans le nouveau) ajoutés / modifiés. */
function diffHighlight(before: DevisContenu, after: DevisContenu): EditHighlight {
  const byDesc = new Map(before.lignes.map((l) => [l.description, l]));
  const added: number[] = [];
  const modified: number[] = [];
  after.lignes.forEach((l, i) => {
    const b = byDesc.get(l.description);
    if (!b) added.push(i);
    else if (
      b.quantite !== l.quantite ||
      b.prix_unitaire_ht !== l.prix_unitaire_ht ||
      b.tva !== l.tva
    )
      modified.push(i);
  });
  return { added, modified };
}

export function CommandBar({
  tradeId,
  contenu,
  accent,
  onApply,
}: {
  tradeId: string;
  contenu: DevisContenu;
  accent: string;
  onApply: (next: DevisContenu, highlight: EditHighlight, deltaTtc: number) => void;
}) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<DevisContenu | null>(null);
  const history = useRef<ChatMessage[]>([]);
  const speechBase = useRef("");

  const {
    supported: micSupported,
    listening,
    error: micError,
    start: micStart,
    stop: micStop,
  } = useSpeech((text, isFinal) => {
    const merged = (speechBase.current + " " + text).replace(/\s+/g, " ").trim();
    setInput(merged);
    if (isFinal) speechBase.current = merged;
  });

  function toggleMic() {
    if (busy) return;
    if (listening) micStop();
    else {
      speechBase.current = input;
      micStart();
    }
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    if (listening) micStop();
    speechBase.current = "";
    setInput("");
    setBusy(true);
    setReply(null);

    const before = contenu;
    history.current = [
      ...history.current,
      { role: "user" as const, content: message },
    ].slice(-8);

    let res: Awaited<ReturnType<typeof chatEditDemoDevis>>;
    try {
      res = await chatEditDemoDevis({
        tradeId,
        contenu: before,
        message,
        history: history.current,
      });
    } catch {
      res = {
        contenu: before,
        reply: "Petit souci, reformule en une phrase courte.",
        ops: [],
        applied: false,
        source: "demo",
      };
    }

    history.current = [
      ...history.current,
      { role: "assistant" as const, content: res.reply },
    ].slice(-8);

    if (res.applied) {
      const highlight = diffHighlight(before, res.contenu);
      const delta = res.contenu.total_ttc - before.total_ttc;
      setUndoSnapshot(before);
      onApply(res.contenu, highlight, delta);
    }
    setReply(res.reply);
    setBusy(false);
  }

  function undo() {
    if (!undoSnapshot) return;
    const restore = undoSnapshot;
    setUndoSnapshot(null);
    onApply(restore, { added: [], modified: [] }, 0);
    setReply("Modification annulée — devis restauré.");
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-4 print:hidden">
      <div className="pointer-events-auto w-full max-w-2xl">
        {/* Réponse éphémère de l'assistant */}
        {reply && (
          <div className="demo-toast mb-2 flex items-start gap-2 rounded-2xl bg-stone-900/95 px-4 py-2.5 text-sm text-stone-100 shadow-xl ring-1 ring-white/10 backdrop-blur">
            <span className="mt-0.5 text-amber-400">✦</span>
            <span className="flex-1">{reply}</span>
            {undoSnapshot && (
              <button
                onClick={undo}
                className="shrink-0 rounded-md px-1.5 text-xs font-semibold text-amber-300 underline-offset-2 hover:underline"
              >
                Annuler
              </button>
            )}
            <button
              onClick={() => setReply(null)}
              className="shrink-0 text-stone-500 hover:text-stone-300"
              aria-label="Fermer"
            >
              ×
            </button>
          </div>
        )}

        {/* Suggestions */}
        <div className="mb-2 flex flex-wrap justify-center gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              disabled={busy}
              className="rounded-full border border-stone-300/70 bg-white/80 px-3 py-1 text-xs font-medium text-stone-600 shadow-sm backdrop-blur transition-colors hover:bg-white disabled:opacity-40"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Barre */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex items-center gap-2 rounded-2xl border border-white/10 p-2 pl-4 shadow-2xl ring-1 ring-black/5"
          style={{ backgroundColor: "var(--d-header-bg)" }}
        >
          <span className="hidden text-sm font-semibold sm:block font-display d-accent-text">
            ✦
          </span>
          <input
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              speechBase.current = e.target.value;
            }}
            placeholder={
              listening ? "Parle…" : "Modifie ton devis : « enlève la baignoire », « remise de 10 % »…"
            }
            disabled={busy}
            className="min-w-0 flex-1 bg-transparent text-sm text-stone-100 placeholder:text-stone-500 outline-none disabled:opacity-50"
          />
          {micSupported && (
            <button
              type="button"
              onClick={toggleMic}
              disabled={busy}
              aria-label={listening ? "Arrêter la dictée" : "Dicter à la voix"}
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base transition-all disabled:opacity-40",
                listening
                  ? "animate-pulse bg-red-500/90 text-white"
                  : "bg-stone-800 text-stone-300 hover:bg-stone-700"
              )}
            >
              {listening ? "⏹" : "🎤"}
            </button>
          )}
          <button
            type="submit"
            disabled={busy || input.trim().length === 0}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-stone-900 transition-all disabled:opacity-40"
            style={{ backgroundColor: busy ? "#d6d3d1" : accent, color: "#fff" }}
          >
            {busy ? (
              <span className="inline-flex gap-0.5">
                <span className="animate-bounce">•</span>
                <span className="animate-bounce [animation-delay:0.15s]">•</span>
                <span className="animate-bounce [animation-delay:0.3s]">•</span>
              </span>
            ) : (
              "Envoyer"
            )}
          </button>
        </form>

        {micError === "not-allowed" && (
          <p className="mt-1.5 text-center text-[11px] text-stone-500">
            Micro bloqué — autorise l’accès au microphone pour dicter.
          </p>
        )}
      </div>
    </div>
  );
}
