import { describe, it, expect } from "vitest";
import { decideChiffrageIA, cleUtilisable } from "./chiffrage-ia.mjs";

/** Forme d'une vraie clé, sans en être une : préfixe + longueur, rien d'autre. */
const CLE_PLAUSIBLE = "sk-ant-" + "a".repeat(40);

describe("cleUtilisable", () => {
  it("écarte la valeur de remplacement réellement trouvée dans .env.local", () => {
    // Constatée le 2026-09-06 : 11 caractères, sans préfixe. C'est ce cas-là
    // qui compte — pas une clé imaginaire.
    expect(cleUtilisable("placeholder")).toBe(false);
  });

  it("écarte l'absence, le vide et les valeurs non textuelles", () => {
    expect(cleUtilisable(undefined)).toBe(false);
    expect(cleUtilisable("")).toBe(false);
    expect(cleUtilisable("   ")).toBe(false);
    expect(cleUtilisable(null)).toBe(false);
    expect(cleUtilisable(42)).toBe(false);
  });

  it("écarte une clé au bon préfixe mais trop courte pour en être une", () => {
    expect(cleUtilisable("sk-ant-court")).toBe(false);
  });

  it("écarte une clé d'un autre fournisseur", () => {
    // Une clé OpenAI collée par erreur passerait un simple test de longueur.
    expect(cleUtilisable("sk-" + "b".repeat(48))).toBe(false);
  });

  it("accepte une clé de forme plausible, espaces compris", () => {
    expect(cleUtilisable(CLE_PLAUSIBLE)).toBe(true);
    expect(cleUtilisable(`  ${CLE_PLAUSIBLE}  `)).toBe(true);
  });
});

describe("decideChiffrageIA", () => {
  it("ne mesure rien sans le drapeau — et ne coûte donc rien", () => {
    expect(decideChiffrageIA({ demande: false, cle: CLE_PLAUSIBLE })).toBe("non_demande");
    expect(decideChiffrageIA({ demande: false, cle: undefined })).toBe("non_demande");
  });

  it("mesure quand le drapeau est posé ET la clé utilisable", () => {
    expect(decideChiffrageIA({ demande: true, cle: CLE_PLAUSIBLE })).toBe("mesure");
  });

  it("ÉCHOUE quand la preuve est demandée sans clé — jamais un saut silencieux", () => {
    // Le drapeau dit « je veux la preuve ». Sauter en silence rendrait le
    // contrôle vert sans rien mesurer.
    expect(decideChiffrageIA({ demande: true, cle: "placeholder" })).toBe("cle_absente");
    expect(decideChiffrageIA({ demande: true, cle: undefined })).toBe("cle_absente");
  });
});
