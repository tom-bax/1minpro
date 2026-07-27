import { describe, expect, it } from "vitest";
import { listState } from "./list-state";

describe("listState — une erreur n'est jamais un état vide", () => {
  it("distingue l'échec de chargement de l'absence de données", () => {
    // Le piège exact : Supabase met `data` à null DANS LES DEUX CAS.
    expect(listState({ message: "fetch failed" }, null)).toBe("error");
    expect(listState(null, null)).toBe("empty");
  });

  it("reste en erreur même si des lignes partielles ont été lues", () => {
    // fetchAllRows peut rendre des lignes ET une erreur : le total est partiel,
    // l'afficher comme complet donnerait des chiffres faux.
    expect(listState({ message: "réseau" }, [{ id: 1 }])).toBe("error");
  });

  it("reconnaît une liste réellement vide", () => {
    expect(listState(null, [])).toBe("empty");
    expect(listState(undefined, [])).toBe("empty");
  });

  it("reconnaît une liste chargée", () => {
    expect(listState(null, [{ id: 1 }])).toBe("ready");
  });

  it("traite toute valeur d'erreur truthy comme une erreur", () => {
    expect(listState(new Error("boom"), [])).toBe("error");
    expect(listState("boom", [])).toBe("error");
  });

  // Une erreur « falsy » n'existe pas côté Supabase (c'est null ou un objet),
  // mais on fige le contrat : pas d'erreur ⇒ on fait confiance aux lignes.
  it("ne bascule pas en erreur sur une valeur falsy", () => {
    expect(listState(0, [{ id: 1 }])).toBe("ready");
    expect(listState("", [])).toBe("empty");
  });
});
