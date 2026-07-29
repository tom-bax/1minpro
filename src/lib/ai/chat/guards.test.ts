import { describe, expect, it } from "vitest";
import { nextVersionNumber, chatErrorMessage } from "./guards";

describe("nextVersionNumber — l'historique ne repart pas à zéro", () => {
  it("incrémente la dernière version connue", () => {
    expect(nextVersionNumber(3, null)).toBe(4);
    expect(nextVersionNumber(0, null)).toBe(1);
  });

  it("démarre à 1 quand aucune version n'existe encore", () => {
    expect(nextVersionNumber(null, null)).toBe(1);
    expect(nextVersionNumber(undefined, null)).toBe(1);
  });

  // LE défaut : `(lastVersion?.version_num ?? 0) + 1` traitait une lecture en
  // échec comme « aucune version » → la nouvelle version écrasait la v1, et
  // l'historique des modifications de l'IA devenait faux.
  it("renonce quand la dernière version n'a pas pu être lue", () => {
    expect(nextVersionNumber(3, { message: "réseau" })).toBeNull();
    expect(nextVersionNumber(null, { message: "réseau" })).toBeNull();
  });

  it("renonce sur une valeur aberrante", () => {
    expect(nextVersionNumber(-1, null)).toBeNull();
    expect(nextVersionNumber(1.5, null)).toBeNull();
    expect(nextVersionNumber(Number.NaN, null)).toBeNull();
  });
});

describe("chatErrorMessage — les messages du serveur deviennent visibles", () => {
  // LE défaut côté client : `res.ok` n'était pas regardé, donc un 402 (quota)
  // ou un 429 (limite IA) produisait une bulle d'assistant VIDE.
  it("préfère le message du serveur, qui est le plus précis", () => {
    expect(
      chatErrorMessage(402, { error: "Offre gratuite : 2 modifications par devis." })
    ).toBe("Offre gratuite : 2 modifications par devis.");
  });

  it("ne se laisse pas berner par un message vide ou absent", () => {
    expect(chatErrorMessage(500, { error: "" })).toBe(
      "L'assistant n'a pas pu répondre. Réessaie dans un moment."
    );
    expect(chatErrorMessage(500, { error: "   " })).toContain("Réessaie");
    expect(chatErrorMessage(500, {})).toContain("Réessaie");
    expect(chatErrorMessage(500, null)).toContain("Réessaie");
  });

  it("reste lisible quand le corps n'est pas du JSON exploitable", () => {
    // Un 500 renvoie parfois du HTML : `res.json()` échoue, payload vaut null.
    const msg = chatErrorMessage(500, null);
    expect(msg).not.toContain("undefined");
    expect(msg.length).toBeGreaterThan(10);
  });

  it("dit quoi faire selon le cas", () => {
    expect(chatErrorMessage(401, null)).toContain("Reconnecte-toi");
    expect(chatErrorMessage(404, null)).toContain("plus accessible");
  });

  it("n'expose jamais de jargon technique", () => {
    for (const status of [401, 404, 429, 500, 503]) {
      const msg = chatErrorMessage(status, null);
      expect(msg).not.toMatch(/undefined|null|\[object|Error:|fetch|HTTP/i);
    }
  });
});
