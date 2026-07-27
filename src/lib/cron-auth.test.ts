import { describe, it, expect } from "vitest";
import { verifyCronAuth } from "./cron-auth";

const SECRET = "s3cret-cron";

describe("verifyCronAuth — secret non configuré", () => {
  it.each([undefined, null, ""])(
    "REFUSE d'exécuter quand CRON_SECRET vaut %o (endpoint sortant, jamais ouvert)",
    (secret) => {
      // Régression protégée : l'ancienne logique `if (secret && ...)` laissait
      // l'URL publiquement appelable → envoi d'emails en masse par un tiers.
      const v = verifyCronAuth(`Bearer ${SECRET}`, secret as string | null);
      expect(v).toMatchObject({ ok: false, status: 503 });
    }
  );

  it("refuse même avec un en-tête absent quand le secret manque", () => {
    expect(verifyCronAuth(null, undefined)).toMatchObject({ ok: false, status: 503 });
  });
});

describe("verifyCronAuth — secret configuré", () => {
  it("autorise l'en-tête exact envoyé par Vercel Cron", () => {
    expect(verifyCronAuth(`Bearer ${SECRET}`, SECRET)).toEqual({ ok: true });
  });

  it.each([
    [null, "en-tête absent"],
    ["", "en-tête vide"],
    [SECRET, "secret sans le préfixe Bearer"],
    ["Bearer mauvais-secret", "mauvais secret"],
    ["bearer " + SECRET, "casse du préfixe incorrecte"],
    [`Bearer ${SECRET} `, "espace en trop"],
    [`Basic ${SECRET}`, "mauvais schéma"],
  ])("refuse (401) : %s", (header: string | null, _cas: string) => {
    expect(verifyCronAuth(header, SECRET)).toMatchObject({
      ok: false,
      status: 401,
    });
  });

  it("ne divulgue jamais le secret dans le message d'erreur", () => {
    const v = verifyCronAuth("Bearer faux", SECRET);
    if (!v.ok) expect(v.error).not.toContain(SECRET);
  });
});
