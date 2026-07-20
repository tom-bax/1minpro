import { describe, it, expect } from "vitest";
import type { DevisContenu, LigneDevis } from "@/types/devis";
import { computeTotals } from "@/lib/devis/totals";
import {
  generateShareToken,
  computeShareExpiry,
  isShareValid,
  buildShareUrl,
} from "@/lib/devis/share";
import { evaluateClientResponse } from "@/lib/devis/respond-guard";
import { canTransition, isStatutFinal, STATUT } from "@/lib/devis/statuts";
import { buildAcompteContenu } from "@/lib/facturation/from-devis";

/**
 * Test d'intégration du **parcours commercial** — génération → partage →
 * acceptation client → devis facturable.
 *
 * Contrairement aux tests unitaires (une fonction), il **compose les fonctions
 * pures réelles** de bout en bout pour verrouiller les **contrats entre étapes** :
 * un changement de forme à une couture (token, statut, totaux, TVA) casse ici,
 * pas seulement dans l'unité isolée. Miroir « moitié commerciale » de
 * `wedge-chain.test.ts` (qui couvre la moitié « génération calibrée »).
 *
 * Les frontières I/O (Supabase, email) ne sont pas exécutées : seule la logique
 * décidable l'est.
 */

// Horloge fixe → expiration/temps déterministes.
const T0 = new Date("2026-07-01T09:00:00Z"); // émission
const T_AVANT_EXPIRY = new Date("2026-07-15T09:00:00Z"); // client répond à temps
const T_APRES_EXPIRY = new Date("2026-08-15T09:00:00Z"); // lien périmé

describe("Parcours commercial — bout en bout", () => {
  it("génère → partage → accepte → facture, en préservant totaux et TVA", () => {
    // ── Étape 1 : génération (totaux calculés serveur, jamais par l'IA) ──────
    // Multi-TVA volontaire (10 % rénovation + 20 %) pour éprouver la
    // préservation des taux jusqu'à la facture d'acompte.
    const lignesIA: Omit<LigneDevis, "total_ht">[] = [
      { description: "Pose cloison BA13", quantite: 10, unite: "m²", prix_unitaire_ht: 50, tva: 10 },
      { description: "Fourniture spéciale", quantite: 2, unite: "u", prix_unitaire_ht: 100, tva: 20 },
    ];
    const totals = computeTotals(lignesIA);
    expect(totals.total_ht).toBe(700); // 500 + 200
    expect(totals.total_tva).toBe(90); // 500*10% + 200*20% = 50 + 40
    expect(totals.total_ttc).toBe(790);

    const devis: DevisContenu = {
      titre: "Rénovation séjour",
      description_travaux: "Cloison + fourniture",
      lignes: totals.lignesWithTotals,
      total_ht: totals.total_ht,
      total_tva: totals.total_tva,
      total_ttc: totals.total_ttc,
      validite_jours: 30,
    };

    // ── Étape 2 : partage (token + expiration + URL publique) ────────────────
    const token = generateShareToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/); // 32 octets base64url
    const expiry = computeShareExpiry(devis.validite_jours, T0);
    const shareUrl = buildShareUrl("https://1minpro.com", token);
    expect(shareUrl).toBe(`https://1minpro.com/devis/${token}`);
    // Contrat : le lien est valide avant l'échéance, invalide après.
    expect(isShareValid(expiry.toISOString(), T_AVANT_EXPIRY)).toBe(true);
    expect(isShareValid(expiry.toISOString(), T_APRES_EXPIRY)).toBe(false);

    // ── Étape 3 : le client accepte à temps (signature « Bon pour accord ») ──
    const decision = evaluateClientResponse({
      action: "accept",
      signature: "Client SARL",
      statut: STATUT.ENVOYE,
      shareExpiresAt: expiry.toISOString(),
      now: T_AVANT_EXPIRY,
    });
    expect(decision).toEqual({ ok: true, statut: "accepte", signature: "Client SARL" });

    // ── Étape 4 : transition de statut cohérente + immuabilité ───────────────
    expect(canTransition(STATUT.ENVOYE, STATUT.ACCEPTE)).toBe(true);
    const statutFinal = decision.ok ? decision.statut : STATUT.ENVOYE;
    expect(isStatutFinal(statutFinal)).toBe(true);
    // Un devis accepté est figé : ni nouvelle transition, ni nouvelle réponse.
    expect(canTransition(statutFinal, STATUT.REFUSE)).toBe(false);
    expect(
      evaluateClientResponse({
        action: "accept",
        signature: "Quelqu'un d'autre",
        statut: statutFinal,
        shareExpiresAt: expiry.toISOString(),
        now: T_AVANT_EXPIRY,
      })
    ).toMatchObject({ ok: false, code: "already" });

    // ── Étape 5 : le devis accepté est facturable (acompte 30 %) ─────────────
    const { contenu: acompte, acompte_pct } = buildAcompteContenu(devis, 30);
    expect(acompte_pct).toBe(30);
    // Contrat montant : l'acompte HT = 30 % du HT du devis.
    expect(acompte.total_ht).toBe(Math.round(devis.total_ht * 0.3 * 100) / 100); // 210
    // Contrat TVA : une ligne par taux, taux préservés (jamais écrasés).
    const parTaux = new Map(acompte.lignes.map((l) => [l.tva, l.total_ht]));
    expect(parTaux.get(10)).toBe(150); // 30 % de 500
    expect(parTaux.get(20)).toBe(60); // 30 % de 200
    expect(acompte.total_tva).toBe(27); // 150*10% + 60*20% = 15 + 12
  });

  it("bloque l'acceptation après expiration du lien (couture partage↔réponse)", () => {
    const expiry = computeShareExpiry(30, T0);
    const decision = evaluateClientResponse({
      action: "accept",
      signature: "Client SARL",
      statut: STATUT.ENVOYE,
      shareExpiresAt: expiry.toISOString(),
      now: T_APRES_EXPIRY,
    });
    expect(decision).toMatchObject({ ok: false, code: "expired" });
  });

  it("un refus n'exige pas de signature et fige aussi le devis", () => {
    const expiry = computeShareExpiry(30, T0);
    const decision = evaluateClientResponse({
      action: "refuse",
      statut: STATUT.ENVOYE,
      shareExpiresAt: expiry.toISOString(),
      now: T_AVANT_EXPIRY,
    });
    expect(decision).toEqual({ ok: true, statut: "refuse", signature: null });
    expect(isStatutFinal("refuse")).toBe(true);
    expect(canTransition("refuse", STATUT.ACCEPTE)).toBe(false);
  });
});
