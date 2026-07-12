"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  FEEDBACK_QUESTIONS,
  EMPTY_ANSWERS,
  answersComplete,
  type FeedbackAnswers,
} from "@/lib/demo/feedback";

export function FeedbackForm({
  onSubmit,
  accent,
}: {
  onSubmit: (answers: FeedbackAnswers, prenom: string) => void;
  accent: string;
}) {
  const [answers, setAnswers] = useState<FeedbackAnswers>({ ...EMPTY_ANSWERS });
  const [prenom, setPrenom] = useState("");
  const [touched, setTouched] = useState(false);

  const complete = answersComplete(answers);

  function set<K extends keyof FeedbackAnswers>(key: K, value: FeedbackAnswers[K]) {
    setAnswers((a) => ({ ...a, [key]: value }));
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">Ton avis en 30 secondes</h2>
        <p className="text-sm text-muted-foreground">
          5 questions rapides. C’est ça qui fait avancer l’outil — sois franc.
        </p>
      </div>

      {/* Prénom (optionnel) */}
      <div>
        <label className="mb-1 block text-sm font-medium text-foreground">
          Ton prénom <span className="font-normal text-muted-foreground">(optionnel)</span>
        </label>
        <input
          type="text"
          value={prenom}
          onChange={(e) => setPrenom(e.target.value)}
          placeholder="Ex : Karim"
          className="w-full max-w-xs rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
        />
      </div>

      {FEEDBACK_QUESTIONS.map((q) => (
        <div key={q.id} className="space-y-2">
          <div>
            <label className="block text-sm font-semibold text-foreground">
              {q.question}
              {q.required && <span style={{ color: accent }}> *</span>}
            </label>
            {q.hint && (
              <p className="text-xs text-muted-foreground">{q.hint}</p>
            )}
          </div>

          {q.type === "rating" && (
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => {
                const active = (answers.credibilite ?? 0) >= n;
                return (
                  <button
                    key={n}
                    type="button"
                    aria-label={`${n} sur 5`}
                    onClick={() => set("credibilite", n)}
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-lg text-lg transition-all",
                      active
                        ? "scale-105 text-white"
                        : "bg-muted text-muted-foreground hover:bg-muted/70"
                    )}
                    style={active ? { backgroundColor: accent } : undefined}
                  >
                    ★
                  </button>
                );
              })}
            </div>
          )}

          {q.type === "choice" && q.choices && (
            <div className="flex flex-wrap gap-2">
              {q.choices.map((c) => {
                const active = answers[q.id] === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => set(q.id, c.value as never)}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all",
                      active
                        ? "border-transparent text-white"
                        : "border-input bg-background text-foreground hover:bg-muted"
                    )}
                    style={active ? { backgroundColor: accent } : undefined}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          )}

          {q.type === "text" && (
            <textarea
              value={answers.manque}
              onChange={(e) => set("manque", e.target.value)}
              rows={3}
              placeholder="Ex : il me faudrait mon logo, mes vrais tarifs, l'envoi au client par mail…"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
            />
          )}
        </div>
      ))}

      {touched && !complete && (
        <p className="text-sm text-destructive">
          Merci de répondre aux 5 questions marquées d’une étoile.
        </p>
      )}

      <button
        type="button"
        onClick={() => {
          setTouched(true);
          if (complete) onSubmit(answers, prenom.trim());
        }}
        disabled={!complete}
        className={cn(
          "w-full rounded-lg px-4 py-3 text-sm font-semibold text-white transition-all sm:w-auto sm:px-8",
          complete ? "hover:opacity-90" : "cursor-not-allowed opacity-40"
        )}
        style={{ backgroundColor: accent }}
      >
        Envoyer mon avis
      </button>
    </div>
  );
}
