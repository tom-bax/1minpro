import { describe, it, expect } from "vitest";
import { peutEtreCorrigee } from "./correction";

describe("peutEtreCorrigee", () => {
  it("autorise la correction d'une facture émise", () => {
    expect(peutEtreCorrigee("solde", "emise")).toBe(true);
    expect(peutEtreCorrigee("acompte", "emise")).toBe(true);
    expect(peutEtreCorrigee("situation", "emise")).toBe(true);
  });

  it("autorise la correction d'une facture déjà payée", () => {
    // Encaissée ne veut pas dire juste : un montant erroné déjà réglé se
    // corrige par un avoir, suivi d'un remboursement ou d'une nouvelle facture.
    expect(peutEtreCorrigee("solde", "payee")).toBe(true);
  });

  it("refuse un brouillon — rien à annuler, et un numéro de séquence consommé pour rien", () => {
    expect(peutEtreCorrigee("solde", "brouillon")).toBe(false);
  });

  it("refuse une facture déjà annulée", () => {
    expect(peutEtreCorrigee("solde", "annulee")).toBe(false);
  });

  it("refuse d'annuler un avoir par un autre avoir", () => {
    // La correction d'une correction est une nouvelle facture, pas un second
    // contre-passage : deux avoirs en chaîne rendent le registre illisible.
    expect(peutEtreCorrigee("avoir", "emise")).toBe(false);
    expect(peutEtreCorrigee("avoir", "payee")).toBe(false);
  });

  it("refuse un statut inconnu plutôt que de l'autoriser par défaut", () => {
    // Sur un registre comptable, l'inconnu ne vaut pas permission.
    expect(peutEtreCorrigee("solde", "")).toBe(false);
    expect(peutEtreCorrigee("solde", "en_attente")).toBe(false);
  });
});
