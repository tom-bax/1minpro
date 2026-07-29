import { describe, expect, it } from "vitest";
import { libelleChamp, messageValidation } from "./champs";

describe("libelleChamp", () => {
  it("traduit les noms techniques en libellés du formulaire", () => {
    expect(libelleChamp(["siret"])).toBe("SIRET");
    expect(libelleChamp(["adresse_complete"])).toBe("Adresse");
    expect(libelleChamp(["mediateur_url"])).toBe("Lien du médiateur");
  });

  it("remonte au champ racine sur un chemin imbriqué", () => {
    expect(libelleChamp(["assurance_decennale", "assureur"])).toBe("Assurance décennale");
    expect(libelleChamp(["certifications", 0, "numero"])).toBe("Certifications");
  });

  // Dictionnaire partagé : le catalogue et le profil traduisent pareil.
  it("couvre aussi les champs d'une prestation du catalogue", () => {
    expect(libelleChamp(["prix_mo_unitaire_ht"])).toBe("Prix unitaire HT");
    expect(libelleChamp(["temps_minutes_par_unite"])).toBe("Temps par unité");
    expect(libelleChamp(["unite"])).toBe("Unité");
  });

  it("reste lisible sur un champ inconnu, sans underscore apparent", () => {
    expect(libelleChamp(["un_nouveau_champ"])).toBe("un nouveau champ");
    expect(libelleChamp([])).toBe("Un champ");
  });
});

describe("messageValidation — aucun jargon sous les yeux de l'artisan", () => {
  // LE défaut : `${path.join(".")}: ${message}` affichait
  // « adresse_complete: Required » — nom de colonne + anglais de Zod.
  it("ne laisse jamais passer un nom technique de colonne", () => {
    const msg = messageValidation(["adresse_complete"], "Required");
    expect(msg).not.toContain("adresse_complete");
    expect(msg).toContain("Adresse");
  });

  it("remplace les messages par défaut de Zod, en anglais", () => {
    for (const zod of ["Required", "Invalid url", "Expected number", "Too small", "Too big"]) {
      const msg = messageValidation(["mediateur_url"], zod);
      expect(msg).not.toContain(zod);
      expect(msg).toContain("Lien du médiateur");
    }
  });

  // Ceux-là ont été écrits POUR l'artisan : il ne faut pas les perdre.
  it("conserve les messages métier du schéma", () => {
    expect(messageValidation(["siret"], "SIRET : 14 chiffres sans espace")).toBe(
      "SIRET : 14 chiffres sans espace"
    );
  });

  it("préfixe du libellé quand le message ne le porte pas déjà", () => {
    expect(messageValidation(["taux_horaire"], "doit être positif")).toBe(
      "Taux horaire : doit être positif"
    );
  });

  it("reste en français et sans marqueur technique", () => {
    // Le point final est de la ponctuation ; ce qu'on bannit, c'est le nom de
    // colonne (underscore), les indices de tableau et les valeurs JS nues.
    const msg = messageValidation(["certifications", 0, "numero"], "Required");
    expect(msg).not.toMatch(/_|\[|\]|undefined|null/);
    expect(msg).toContain("Certifications");
  });
});
