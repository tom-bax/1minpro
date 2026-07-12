import { describe, it, expect } from "vitest";
import {
  buildDemoDevis,
  detectSurface,
  detectTypeBatiment,
  selectLines,
} from "./generator";
import { DevisContenuSchema } from "@/types/devis";
import { TRADES, getTrade } from "./trades";

// Heure locale explicite (mois 0-indexé : 5 = juin) pour éviter tout décalage de fuseau.
const FIXED = new Date(2026, 5, 1, 12, 0, 0);

describe("detectSurface", () => {
  it.each([
    ["salle de bain de 6 m²", 6],
    ["séjour 30m2", 30],
    ["surface de 12.5 m²", 12.5],
    ["appartement 70 m² complet", 70],
    ["pièce de 8,5 m2", 8.5],
  ])("extrait la surface de « %s »", (txt, expected) => {
    expect(detectSurface(txt)).toBe(expected);
  });

  it("retourne undefined sans surface", () => {
    expect(detectSurface("remplacement d'un chauffe-eau")).toBeUndefined();
  });
});

describe("detectTypeBatiment", () => {
  it("détecte un local professionnel", () => {
    expect(detectTypeBatiment("rénovation d'un local commercial")).toBe(
      "local_professionnel"
    );
  });
  it("détecte un logement neuf", () => {
    expect(detectTypeBatiment("électricité d'une maison neuve")).toBe(
      "logement_neuf"
    );
  });
  it("logement existant par défaut", () => {
    expect(detectTypeBatiment("rénovation salle de bain")).toBe(
      "logement_existant"
    );
  });
});

describe("selectLines", () => {
  it("garantit au moins 3 lignes même sur une description vague", () => {
    const trade = getTrade("peintre")!;
    const lines = selectLines(trade, "des travaux", undefined);
    expect(lines.length).toBeGreaterThanOrEqual(3);
  });

  it("met la dépose en première position quand on remplace", () => {
    const trade = getTrade("menuisier")!;
    const lines = selectLines(trade, "remplacement de 4 fenêtres", undefined);
    expect(lines[0].item.depose).toBe(true);
  });

  it("détecte une quantité accolée à un mot-clé (« 4 fenêtres »)", () => {
    const trade = getTrade("menuisier")!;
    const lines = selectLines(trade, "pose de 4 fenêtres PVC", undefined);
    const fen = lines.find((l) => l.item.ref === "ME-FEN");
    expect(fen?.quantite).toBe(4);
  });

  it("dimensionne les lignes surfaciques sur la surface (avec coef de perte)", () => {
    const trade = getTrade("carreleur")!;
    const lines = selectLines(trade, "carrelage sol gres cerame", 100);
    const sol = lines.find((l) => l.item.ref === "CA-SOL");
    expect(sol?.quantite).toBe(105); // 100 * 1.05
  });
});

describe("buildDemoDevis", () => {
  it("produit un devis valide pour les 9 métiers (premier exemple)", () => {
    for (const trade of TRADES) {
      const devis = buildDemoDevis(trade.id, trade.examples[0], { now: FIXED });
      const parsed = DevisContenuSchema.safeParse(devis.contenu);
      expect(parsed.success, `${trade.id}: ${JSON.stringify(parsed.error?.issues)}`).toBe(true);
      expect(devis.contenu.lignes.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("est déterministe (même entrée → même sortie)", () => {
    const a = buildDemoDevis("plombier", "rénovation salle de bain 6 m²", { now: FIXED });
    const b = buildDemoDevis("plombier", "rénovation salle de bain 6 m²", { now: FIXED });
    expect(a).toEqual(b);
  });

  it("calcule des totaux cohérents (HT + TVA = TTC)", () => {
    const devis = buildDemoDevis("electricien", "mise aux normes tableau 70 m²", {
      now: FIXED,
    });
    const { total_ht, total_tva, total_ttc } = devis.contenu;
    expect(Math.round((total_ht + total_tva) * 100) / 100).toBe(total_ttc);
    // somme des lignes = total HT
    const sumLignes =
      Math.round(
        devis.contenu.lignes.reduce((s, l) => s + l.total_ht, 0) * 100
      ) / 100;
    expect(sumLignes).toBe(total_ht);
    expect(total_ttc).toBeGreaterThan(0);
  });

  it("applique 10% en rénovation logement existant", () => {
    const devis = buildDemoDevis("carreleur", "pose carrelage sol 20 m²", {
      now: FIXED,
    });
    expect(devis.tva.taux).toBe(10);
    expect(devis.contenu.lignes.every((l) => l.tva === 10)).toBe(true);
  });

  it("applique 5,5% sur une isolation (amélioration énergétique)", () => {
    const devis = buildDemoDevis("plaquiste", "doublage isolant laine de verre 30 m²", {
      now: FIXED,
    });
    const isolation = devis.contenu.lignes.find((l) =>
      /doublage isolant/i.test(l.description)
    );
    expect(isolation?.tva).toBe(5.5);
    expect(devis.tva.taux).toBe(5.5);
    expect(devis.tva.alerteAttestationClient).toBe(true);
  });

  it("force 20% sur un local professionnel", () => {
    const devis = buildDemoDevis("electricien", "installation d'un local commercial 50 m²", {
      now: FIXED,
    });
    expect(devis.contenu.lignes.every((l) => l.tva === 20)).toBe(true);
  });

  it("mélange les taux quand énergétique + standard cohabitent", () => {
    const devis = buildDemoDevis(
      "plaquiste",
      "cloison 20 m² et doublage isolant laine de verre 15 m²",
      { now: FIXED }
    );
    const taux = new Set(devis.contenu.lignes.map((l) => l.tva));
    expect(taux.size).toBeGreaterThan(1);
    expect(devis.tvaMultiple).toBe(true);
  });

  it("préremplit la raison sociale et la remplace si fournie", () => {
    const defaut = buildDemoDevis("peintre", "peinture 40 m²", { now: FIXED });
    expect(defaut.artisan.raisonSociale).toBe("Atelier Peinture & Déco");
    const custom = buildDemoDevis("peintre", "peinture 40 m²", {
      now: FIXED,
      entreprise: "SARL Couleurs du Sud",
    });
    expect(custom.artisan.raisonSociale).toBe("SARL Couleurs du Sud");
  });

  it("génère un numéro de devis stable et daté", () => {
    const devis = buildDemoDevis("macon", "dalle béton 25 m²", { now: FIXED });
    expect(devis.numero).toMatch(/^DEV-2026-\d{4}$/);
    expect(devis.date).toBe("2026-06-01");
  });

  it("lève une erreur sur un métier inconnu", () => {
    expect(() => buildDemoDevis("astronaute", "fusée")).toThrow();
  });
});
