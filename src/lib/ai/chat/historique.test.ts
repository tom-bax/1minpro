import { describe, it, expect } from "vitest";
import { limiterHistorique, mentionHistoriqueTronque } from "@/lib/ai/chat/historique";
import { AI_CHAT_MAX_HISTORY } from "@/lib/ai/config";

const echange = (i: number) => ({ role: "user" as const, content: `message ${i}` });
const conversation = (n: number) => Array.from({ length: n }, (_, i) => echange(i));

describe("limiterHistorique", () => {
  it("laisse passer une conversation courte sans rien couper", () => {
    const messages = conversation(5);
    expect(limiterHistorique(messages, AI_CHAT_MAX_HISTORY)).toEqual({ messages, tronques: 0 });
  });

  it("garde les DERNIERS messages, pas les premiers", () => {
    // Le contexte utile est le plus récent : couper par la fin viderait la
    // conversation de ce dont l'artisan est en train de parler.
    const { messages } = limiterHistorique(conversation(25), 3);
    expect(messages.map((m) => m.content)).toEqual(["message 22", "message 23", "message 24"]);
  });

  it("compte ce qui a été écarté", () => {
    expect(limiterHistorique(conversation(25), AI_CHAT_MAX_HISTORY).tronques).toBe(
      25 - AI_CHAT_MAX_HISTORY
    );
  });

  it("ne coupe rien exactement au plafond", () => {
    const { tronques } = limiterHistorique(conversation(AI_CHAT_MAX_HISTORY), AI_CHAT_MAX_HISTORY);
    expect(tronques).toBe(0);
  });

  it("tolère un plafond nul ou négatif sans rendre de messages fantômes", () => {
    expect(limiterHistorique(conversation(4), 0)).toEqual({ messages: [], tronques: 4 });
  });

  it("ne modifie pas le tableau reçu", () => {
    const messages = conversation(25);
    limiterHistorique(messages, 3);
    expect(messages).toHaveLength(25);
  });
});

describe("mentionHistoriqueTronque", () => {
  it("ne dit rien quand la conversation est entière", () => {
    expect(mentionHistoriqueTronque(0)).toBeNull();
  });

  it("annonce le nombre de messages manquants", () => {
    expect(mentionHistoriqueTronque(5)).toContain("Les 5 premiers messages");
  });

  it("dit au modèle quoi faire de cette ignorance", () => {
    // Sans consigne, un modèle comble le vide : c'est ainsi qu'il propose de
    // refaire une modification que l'artisan venait justement d'annuler.
    const msg = mentionHistoriqueTronque(5)!;
    expect(msg).toMatch(/demande-lui de préciser/i);
    expect(msg).toMatch(/au lieu de supposer/i);
  });
});
