import { describe, it, expect } from "vitest";
import { decideProfil, PROFIL_INDISPONIBLE } from "@/lib/profil/lecture";

const PROFIL = { taux_horaire: 58, abonnement_status: "active" };

describe("decideProfil", () => {
  it("utilise le profil quand il est lu", () => {
    expect(decideProfil({ data: PROFIL, error: null })).toBe("ok");
  });

  it("tolère l'absence de profil — un compte neuf est légitime", () => {
    // Refuser ici bloquerait un artisan qui vient de s'inscrire, sans raison.
    expect(decideProfil({ data: null, error: null })).toBe("absent");
    expect(decideProfil({ data: undefined, error: null })).toBe("absent");
  });

  it("refuse quand la lecture a échoué", () => {
    expect(decideProfil({ data: null, error: new Error("réseau") })).toBe("refus");
  });

  it("refuse même si des données accompagnent l'erreur", () => {
    // Une réponse partielle n'est pas une réponse : on ignore ce qui manque.
    expect(decideProfil({ data: PROFIL, error: { message: "timeout" } })).toBe("refus");
  });

  it("ne confond pas « pas de profil » et « profil illisible »", () => {
    // C'est TOUTE la raison d'être de ce module : les deux arrivaient jusqu'ici
    // avec `data` à null, et produisaient le même devis chiffré à côté.
    expect(decideProfil({ data: null, error: null })).not.toBe(
      decideProfil({ data: null, error: new Error("boom") })
    );
  });
});

describe("PROFIL_INDISPONIBLE", () => {
  it("dit ce qui ne sera PAS fait, et invite à réessayer", () => {
    expect(PROFIL_INDISPONIBLE).toMatch(/réessaie/i);
    expect(PROFIL_INDISPONIBLE).toMatch(/pas les tiennes/i);
  });

  it("ne contient aucun jargon technique", () => {
    for (const terme of ["Supabase", "profil_id", "null", "API", "500"]) {
      expect(PROFIL_INDISPONIBLE.toLowerCase()).not.toContain(terme.toLowerCase());
    }
  });
});
