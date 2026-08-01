import { describe, it, expect } from "vitest";
import {
  rechercherPrestations,
  formatterResultatRecherche,
  MAX_RESULTATS_RECHERCHE,
} from "@/lib/ai/chat/recherche-catalogue";

/** Catalogue plaquiste réaliste — les noms viennent de l'exemple livré dans l'app. */
const CATALOGUE = [
  { nom: "Cloison placo BA13 sur ossature 72/48", categorie: "Cloisons", description: null },
  { nom: "Doublage placo + isolant (contre-cloison)", categorie: "Doublage", description: null },
  { nom: "Cloison hydrofuge (pièces humides)", categorie: "Cloisons", description: null },
  { nom: "Plafond placo sur ossature", categorie: "Plafonds", description: null },
  { nom: "Isolation laine de verre 100 mm", categorie: "Isolation", description: null },
  { nom: "Jointoiement 3 passes (prêt à peindre)", categorie: "Finitions", description: "bandes et joints" },
  { nom: "Bande d'angle saillant", categorie: "Finitions", description: null },
  { nom: "Pose trappe de visite alu", categorie: "Divers", description: null },
];

describe("rechercherPrestations — les trois façons de ne rien trouver", () => {
  it("trouve malgré les accents absents de la requête", () => {
    // « pieces humides » vs « pièces humides » : l'ancien includes() rendait vide,
    // et le modèle en concluait que l'artisan n'avait pas cette prestation.
    const { resultats, total } = rechercherPrestations(CATALOGUE, "pieces humides");
    expect(total).toBeGreaterThan(0);
    expect(resultats[0].nom).toBe("Cloison hydrofuge (pièces humides)");
  });

  it("trouve sur une requête multi-mots qui n'est pas une sous-chaîne exacte", () => {
    const { resultats } = rechercherPrestations(CATALOGUE, "cloison placo BA13");
    expect(resultats[0].nom).toBe("Cloison placo BA13 sur ossature 72/48");
  });

  it("trouve malgré le pluriel de la requête", () => {
    const { resultats } = rechercherPrestations(CATALOGUE, "joints");
    expect(resultats.map((r) => r.nom)).toContain("Jointoiement 3 passes (prêt à peindre)");
  });
});

describe("rechercherPrestations — classement", () => {
  it("place l'expression exacte devant les correspondances par mots", () => {
    const { resultats } = rechercherPrestations(CATALOGUE, "plafond placo");
    expect(resultats[0].nom).toBe("Plafond placo sur ossature");
  });

  it("privilégie le nom sur la catégorie et la description", () => {
    const { resultats } = rechercherPrestations(CATALOGUE, "jointoiement");
    expect(resultats[0].nom).toBe("Jointoiement 3 passes (prêt à peindre)");
  });

  it("rend un ordre déterministe à score égal", () => {
    const a = rechercherPrestations(CATALOGUE, "ossature").resultats.map((r) => r.nom);
    const b = rechercherPrestations([...CATALOGUE].reverse(), "ossature").resultats.map((r) => r.nom);
    // Même demande, même réponse : sinon la même question aboutirait un coup sur deux.
    expect(a).toEqual(b);
  });

  it("retombe sur la sous-chaîne quand la requête n'a aucun mot-clé retenu", () => {
    // « mur » fait 3 lettres : sous le seuil des mots-clés. Sans repli, la
    // recherche rendrait vide sur une demande parfaitement légitime.
    const { resultats } = rechercherPrestations(
      [{ nom: "Mur ossature bois", categorie: null, description: null }],
      "mur"
    );
    expect(resultats).toHaveLength(1);
  });

  it("ne rend rien sur une requête vide, sans faire semblant", () => {
    expect(rechercherPrestations(CATALOGUE, "   ")).toEqual({ resultats: [], total: 0 });
  });
});

describe("rechercherPrestations — troncature annoncée", () => {
  const gros = Array.from({ length: 12 }, (_, i) => ({
    nom: `Cloison type ${String(i).padStart(2, "0")}`,
    categorie: "Cloisons",
    description: null,
  }));

  it("limite les résultats mais compte TOUTES les correspondances", () => {
    const { resultats, total } = rechercherPrestations(gros, "cloison");
    expect(resultats).toHaveLength(MAX_RESULTATS_RECHERCHE);
    expect(total).toBe(12); // ce que le modèle doit savoir pour ne pas conclure trop vite
  });
});

describe("formatterResultatRecherche — ce que lit le modèle", () => {
  it("dit explicitement qu'il n'y a rien, et interdit d'inventer", () => {
    const txt = formatterResultatRecherche("chape liquide", [], 0);
    expect(txt).toContain("Aucune prestation");
    expect(txt).toContain("Ne propose pas de prix inventé");
  });

  it("liste prix et unité de chaque correspondance", () => {
    const txt = formatterResultatRecherche("placo", [{ nom: "Cloison BA13", prix: "32€HT", unite: "m²" }], 1);
    expect(txt).toContain("Cloison BA13 — 32€HT / m²");
    expect(txt).not.toContain("non affichée");
  });

  it("annonce le reliquat pour que le modèle affine au lieu de conclure", () => {
    const txt = formatterResultatRecherche(
      "cloison",
      [{ nom: "Cloison A", prix: "30€HT", unite: "m²" }],
      12
    );
    expect(txt).toContain("11 autres correspondances non affichées");
    expect(txt).toContain("précise ta recherche");
  });

  it("accorde au singulier pour une seule correspondance masquée", () => {
    const txt = formatterResultatRecherche("cloison", [{ nom: "A", prix: "30€HT", unite: "m²" }], 2);
    expect(txt).toContain("1 autre correspondance non affichée");
  });
});
