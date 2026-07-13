import { describe, it, expect } from "vitest";
import { stripNonAsciiPrintable } from "./sanitize";

describe("stripNonAsciiPrintable", () => {
  it("laisse une clé JWT propre inchangée (identité)", () => {
    const jwt =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.abc-DEF_123";
    expect(stripNonAsciiPrintable(jwt)).toBe(jwt);
  });

  it("laisse une URL Supabase propre inchangée", () => {
    const url = "https://irzihylsnarurafaqrwx.supabase.co";
    expect(stripNonAsciiPrintable(url)).toBe(url);
  });

  it("retire un espace insécable (U+00A0) — cause typique de l'incident", () => {
    //   est ISO-8859-1 (0xA0) mais interdit dans un en-tête → retiré.
    expect(stripNonAsciiPrintable("abc def")).toBe("abcdef");
  });

  it("retire un caractère hors ISO-8859-1 (code point > 255)", () => {
    // ‘ = guillemet courbe : c'est ce type de caractère qui déclenche
    // « String contains non ISO-8859-1 code point ».
    expect(stripNonAsciiPrintable("key‘end")).toBe("keyend");
  });

  it("retire les espaces, tabulations et sauts de ligne accidentels", () => {
    expect(stripNonAsciiPrintable("  ey Jh\tbGc\niOi  ")).toBe("eyJhbGciOi");
  });

  it("retire les caractères de largeur nulle (U+200B)", () => {
    expect(stripNonAsciiPrintable("ab​cd")).toBe("abcd");
  });

  it("renvoie une chaîne vide pour undefined ou vide", () => {
    expect(stripNonAsciiPrintable(undefined)).toBe("");
    expect(stripNonAsciiPrintable("")).toBe("");
  });

  it("le résultat est toujours encodable en en-tête HTTP (Latin1)", () => {
    const pollué = "eyJ abc‘​def ghi";
    const propre = stripNonAsciiPrintable(pollué);
    // Aucun code point > 255 → jamais d'erreur ISO-8859-1.
    for (const ch of propre) {
      expect(ch.codePointAt(0)!).toBeLessThanOrEqual(0x7e);
    }
  });
});
