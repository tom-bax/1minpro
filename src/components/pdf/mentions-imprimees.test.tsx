import { describe, it, expect, beforeAll } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { FacturePDF } from "./FacturePDF";
import { DevisPDF } from "./DevisPDF";
import {
  buildMentionsLegales,
  MENTION_PENALITES,
} from "@/lib/facturation/mentions";
import { extraireTexte, normaliser, contientTexte } from "./texte-pdf";

/**
 * Rend un composant PDF en tampon d octets.
 *
 * Le cast porte sur l ELEMENT, pas sur les props : `renderToBuffer` attend un
 * `ReactElement<DocumentProps>` et refuse tout composant applicatif. Les routes
 * PDF font exactement le meme cast au meme endroit. Un `as never` pose sur les
 * props ne corrige rien — il deplace l erreur sans la lever, et `tsc` la
 * signale toujours.
 */
async function rendre(composant: unknown, props: unknown): Promise<Buffer> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return renderToBuffer(createElement(composant as any, props as any) as any);
}

/**
 * Les mentions obligatoires sont-elles IMPRIMÉES, et pas seulement calculées ?
 *
 * POURQUOI CE TEST. `buildMentionsLegales()` est une fonction pure, centralisée
 * et déjà testée. Mais rien ne prouvait que le composant les affiche : une
 * unité juste et une intégration muette, c'est exactement la forme du défaut
 * qui a rendu la facture impossible à imprimer pendant des mois — la route
 * demandait une colonne inexistante, et personne ne regardait le document.
 *
 * Vérifier qu'une route rend `%PDF-` prouve qu'un fichier est sorti, rien de
 * plus. Une facture sans SIRET ni mention de pénalités est **non conforme**
 * (art. L441-9 du Code de commerce) et passerait ce contrôle sans une alerte.
 *
 * On lit donc le texte réellement dessiné dans le document.
 */

const ARTISAN = {
  raison_sociale: "PLATRERIE MARTIN",
  siret: "84512376900018",
  adresse_complete: "12 rue des Artisans, 97400 Saint-Denis",
  telephone: "0692000000",
  email_pro: "contact@platrerie-martin.fr",
  tva_intra: "FR40845123769",
};

const CONTENU = {
  titre: "Cloisons et doublage",
  description_travaux: "Fourniture et pose de cloisons BA13 sur ossature.",
  lignes: [
    {
      description: "Cloison 72/48 BA13 simple peau",
      quantite: 20,
      unite: "m2",
      prix_unitaire_ht: 42.5,
      tva: 10,
      total_ht: 850,
    },
  ],
  total_ht: 850,
  total_tva: 85,
  total_ttc: 935,
  conditions: "Acompte de 30 % a la commande.",
  delai_realisation: "3 semaines",
  validite_jours: 30,
};

describe("mentions obligatoires imprimées dans la facture", () => {
  let pdf: Buffer;
  let mentions: string[];

  beforeAll(async () => {
    mentions = buildMentionsLegales({
      siret: ARTISAN.siret,
      tvaIntracom: ARTISAN.tva_intra,
      assuranceDecennale: "AXA n°123456",
      mediateurNom: "CM2C",
      mediateurUrl: "https://cm2c.net",
      delaiPaiementJours: 30,
    });
    pdf = await rendre(FacturePDF, {
      facture: {
        numero: "FAC-2026-001",
        type: "solde",
        contenu: CONTENU,
        emise_le: "2026-09-05",
        net_a_payer_ttc: 935,
        reference_devis: "DEV-2026-001",
      },
      artisan: ARTISAN,
      client: { nom: "Madame Dupont", adresse: "3 allée des Flamboyants" },
      mentions,
    });
  });

  // Anti-vacuité : si l'extraction rendait une chaîne vide, TOUS les `expect`
  // suivants échoueraient — mais on chercherait longtemps du côté du composant.
  it("le texte du PDF est réellement extractible", () => {
    const texte = extraireTexte(pdf);
    expect(texte.length, "aucun texte extrait du PDF").toBeGreaterThan(200);
    expect(normaliser(texte)).toContain("platrerie martin");
  });

  it("imprime CHAQUE mention construite par buildMentionsLegales", () => {
    // Le lien entre la fonction pure et le document. C'est lui qui manquait.
    const absentes = mentions.filter((m) => !contientTexte(pdf, m));
    expect(absentes).toEqual([]);
  });

  it("imprime le SIRET, la TVA intracommunautaire et les pénalités de retard", () => {
    // Nommées une à une : si `buildMentionsLegales` cessait un jour d'en
    // produire une, le test précédent resterait vert en ne vérifiant plus rien.
    expect(contientTexte(pdf, ARTISAN.siret), "SIRET").toBe(true);
    expect(
      contientTexte(pdf, ARTISAN.tva_intra),
      "TVA intracommunautaire",
    ).toBe(true);
    expect(contientTexte(pdf, MENTION_PENALITES), "pénalités de retard").toBe(
      true,
    );
  });

  it("imprime le numéro, le client et le net à payer", () => {
    expect(contientTexte(pdf, "FAC-2026-001"), "numéro de facture").toBe(true);
    expect(contientTexte(pdf, "Madame Dupont"), "nom du client").toBe(true);
    // Un document dont le montant manque est pire qu'un document absent :
    // il part chez le client sans que personne ne s'en aperçoive.
    expect(contientTexte(pdf, "935"), "net à payer").toBe(true);
  });
});

describe("mentions obligatoires imprimées dans le devis", () => {
  let pdf: Buffer;

  beforeAll(async () => {
    pdf = await rendre(DevisPDF, {
      devis: {
        numero: "DEV-2026-001",
        contenu: CONTENU,
        created_at: "2026-09-05T08:00:00.000Z",
      },
      artisan: {
        ...ARTISAN,
        assurance_decennale: { assureur: "AXA", numero_contrat: "123456" },
        mediateur_nom: "CM2C",
        mediateur_url: "https://cm2c.net",
      },
      client: { nom: "Madame Dupont", adresse: "3 allée des Flamboyants" },
    });
  });

  it("le texte du PDF est réellement extractible", () => {
    expect(extraireTexte(pdf).length).toBeGreaterThan(200);
  });

  it("imprime le SIRET, l'assurance décennale et le médiateur", () => {
    // Les trois mentions que le client final doit trouver sur un devis de
    // bâtiment : identité, garantie décennale (art. 1792 Code civil), recours.
    expect(contientTexte(pdf, ARTISAN.siret), "SIRET").toBe(true);
    expect(contientTexte(pdf, "decennale"), "assurance décennale").toBe(true);
    expect(contientTexte(pdf, "CM2C"), "médiateur de la consommation").toBe(
      true,
    );
  });

  it("imprime le total TTC", () => {
    expect(contientTexte(pdf, "935"), "total TTC").toBe(true);
  });
});
