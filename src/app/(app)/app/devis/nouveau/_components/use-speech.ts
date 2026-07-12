"use client";

// Hook de dictée vocale basé sur l'API Web Speech (SpeechRecognition).
// Dégradation gracieuse : si le navigateur ne supporte pas (ex. Firefox) ou hors
// contexte sécurisé (HTTP), `supported` est false et le bouton micro est masqué.
// Nécessite HTTPS ou localhost (Vercel + dev local = OK).

import { useCallback, useEffect, useRef, useState } from "react";

// ── Types minimaux (l'API n'est pas dans lib.dom de façon portable) ──────────
interface SpeechAlternative {
  transcript: string;
}
interface SpeechResult {
  readonly length: number;
  isFinal: boolean;
  [index: number]: SpeechAlternative;
}
interface SpeechResultList {
  readonly length: number;
  [index: number]: SpeechResult;
}
interface SpeechResultEvent extends Event {
  resultIndex: number;
  results: SpeechResultList;
}
interface SpeechErrorEvent extends Event {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getCtor(): SpeechRecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export interface UseSpeech {
  supported: boolean;
  listening: boolean;
  /** "not-allowed" = micro refusé ; "no-speech" = rien entendu ; etc. */
  error: string | null;
  start: () => void;
  stop: () => void;
}

/**
 * @param onText  appelé à chaque résultat : (texte, estFinal).
 *                Les résultats intermédiaires permettent un affichage live.
 */
export function useSpeech(onText: (text: string, isFinal: boolean) => void): UseSpeech {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const onTextRef = useRef(onText);
  // Garde la dernière callback sans recréer la reconnaissance (lue dans onresult).
  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  useEffect(() => {
    // Détection au montage : l'API n'existe que côté navigateur (window).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(!!getCtor());
  }, []);

  // Arrêt de la reconnaissance au démontage (cleanup séparé pour lire le ref courant).
  useEffect(() => {
    const ref = recRef;
    return () => {
      try {
        ref.current?.abort();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const stop = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
  }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) {
      setSupported(false);
      return;
    }
    // Coupe une éventuelle session en cours.
    try {
      recRef.current?.abort();
    } catch {
      /* ignore */
    }

    const rec = new Ctor();
    rec.lang = "fr-FR";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setError(null);
      setListening(true);
    };
    rec.onresult = (e: SpeechResultEvent) => {
      let interim = "";
      let finalT = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const t = r[0]?.transcript ?? "";
        if (r.isFinal) finalT += t;
        else interim += t;
      }
      if (finalT) onTextRef.current(finalT.trim(), true);
      else if (interim) onTextRef.current(interim.trim(), false);
    };
    rec.onerror = (e: SpeechErrorEvent) => {
      setError(e.error || "error");
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      // start() lève si déjà démarré — on ignore.
    }
  }, []);

  return { supported, listening, error, start, stop };
}
