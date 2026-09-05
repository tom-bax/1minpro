import { describe, it, expect } from "vitest";
import { decrireNotification } from "./notification-artisan";

describe("decrireNotification", () => {
  it("ne laisse aucune trace quand la notification est partie", () => {
    // Une trace posée sur un succès rendrait les vraies illisibles.
    expect(decrireNotification({ profilLu: true, destinataire: "a@b.fr", envoi: { sent: true } })).toEqual({
      etat: "envoyee",
      trace: null,
    });
  });

  it("distingue un profil ILLISIBLE d'un profil sans e-mail", () => {
    // Le défaut d'origine : une lecture en échec rend `profile === null`,
    // exactement comme un profil absent. Confondre les deux fait conclure
    // « cet artisan n'a pas d'e-mail » sur une panne de base de données.
    const illisible = decrireNotification({ profilLu: false, destinataire: null, envoi: null });
    const sansEmail = decrireNotification({ profilLu: true, destinataire: null, envoi: null });

    expect(illisible.etat).toBe("profil_illisible");
    expect(sansEmail.etat).toBe("sans_destinataire");
    expect(illisible.trace).not.toBe(sansEmail.trace);
  });

  it("nomme le service non configuré plutôt qu'un échec", () => {
    // En développement, RESEND_API_KEY est absente : ce n'est pas une panne, et
    // le confondre avec une erreur du fournisseur ferait chercher au mauvais endroit.
    const r = decrireNotification({
      profilLu: true,
      destinataire: "a@b.fr",
      envoi: { sent: false, skipped: true },
    });
    expect(r.etat).toBe("service_absent");
    expect(r.trace).toContain("non configuré");
  });

  it("rapporte le motif exact du fournisseur", () => {
    const r = decrireNotification({
      profilLu: true,
      destinataire: "a@b.fr",
      envoi: { sent: false, error: "domain is not verified" },
    });
    expect(r.etat).toBe("echouee");
    expect(r.trace).toContain("domain is not verified");
  });

  it("ne reste pas muet quand le fournisseur échoue SANS motif", () => {
    const r = decrireNotification({ profilLu: true, destinataire: "a@b.fr", envoi: { sent: false } });
    expect(r.etat).toBe("echouee");
    expect(r.trace).toContain("sans motif rapporté");
  });

  it("dénonce un envoi jamais tenté malgré un destinataire connu", () => {
    // Ce n'est pas une issue normale mais un défaut d'enchaînement de
    // l'appelant. Le taire le rendrait invisible pour toujours.
    const r = decrireNotification({ profilLu: true, destinataire: "a@b.fr", envoi: null });
    expect(r.etat).toBe("echouee");
    expect(r.trace).toContain("non tenté");
  });

  it("traite une chaîne vide comme une absence de destinataire", () => {
    // `email_pro` vaut `""` et non `null` si le champ a été vidé sans être effacé.
    expect(decrireNotification({ profilLu: true, destinataire: "", envoi: null }).etat).toBe(
      "sans_destinataire"
    );
    expect(decrireNotification({ profilLu: true, destinataire: undefined, envoi: null }).etat).toBe(
      "sans_destinataire"
    );
  });

  it("préfixe toute trace pour qu'elle se distingue dans agent_runs", () => {
    const cas = [
      { profilLu: false, destinataire: null, envoi: null },
      { profilLu: true, destinataire: null, envoi: null },
      { profilLu: true, destinataire: "a@b.fr", envoi: { sent: false, skipped: true } },
      { profilLu: true, destinataire: "a@b.fr", envoi: { sent: false, error: "boom" } },
    ];
    for (const entree of cas) {
      expect(decrireNotification(entree).trace).toMatch(/^notification artisan : /);
    }
  });
});
