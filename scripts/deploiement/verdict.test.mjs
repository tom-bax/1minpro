import { describe, it, expect } from "vitest";
import { verdictDeploiement, messageReparation, ETATS } from "./verdict.mjs";

const MASTER = "0a4b639aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const PRECEDENT = "7b0eaabbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

const prod = (sha, id = 1) => ({ sha, environment: "Production", id });
const preview = (sha, id = 2) => ({ sha, environment: "Preview", id });
const toujours = (statut) => () => statut;

describe("verdictDeploiement", () => {
  it("dit « à jour » quand la production sert exactement master, avec succès", () => {
    const v = verdictDeploiement({
      shaMaster: MASTER,
      deployments: [prod(MASTER)],
      statutDe: toujours("success"),
    });
    expect(v.etat).toBe(ETATS.A_JOUR);
  });

  it("détecte LE défaut du 2 août : master mergé, production restée en arrière", () => {
    // Le hook avait créé la préversion de la branche, puis rien sur master.
    // Tout avait l'air normal, et le correctif n'était nulle part.
    const v = verdictDeploiement({
      shaMaster: MASTER,
      deployments: [preview(MASTER), prod(PRECEDENT)],
      statutDe: toujours("success"),
    });
    expect(v.etat).toBe(ETATS.MANQUANT);
    expect(v.detail).toContain("0a4b639");
    expect(v.detail).toContain("7b0eaab"); // ce qui est servi, pour situer l'écart
  });

  it("ne prend JAMAIS une préversion pour un déploiement de production", () => {
    // C'est exactement ce qui rendait la panne invisible : une préversion du bon
    // commit existait, et on pouvait croire que le déploiement avait eu lieu.
    const v = verdictDeploiement({
      shaMaster: MASTER,
      deployments: [preview(MASTER)],
      statutDe: toujours("success"),
    });
    expect(v.etat).toBe(ETATS.MANQUANT);
  });

  it("reconnaît « production » quelle que soit la casse", () => {
    const v = verdictDeploiement({
      shaMaster: MASTER,
      deployments: [{ sha: MASTER, environment: "production", id: 1 }],
      statutDe: toujours("success"),
    });
    expect(v.etat).toBe(ETATS.A_JOUR);
  });

  it("signale un déploiement en cours plutôt que de crier au manquant", () => {
    for (const statut of ["pending", "queued", "in_progress", null]) {
      const v = verdictDeploiement({
        shaMaster: MASTER,
        deployments: [prod(MASTER)],
        statutDe: toujours(statut),
      });
      expect(v.etat, `statut ${statut}`).toBe(ETATS.EN_COURS);
    }
  });

  it("signale un build de production en échec", () => {
    for (const statut of ["failure", "error"]) {
      const v = verdictDeploiement({
        shaMaster: MASTER,
        deployments: [prod(MASTER)],
        statutDe: toujours(statut),
      });
      expect(v.etat, `statut ${statut}`).toBe(ETATS.ECHOUE);
    }
  });

  it("retient le dernier essai quand un commit a été redéployé", () => {
    // Un redéploiement succède souvent à un échec : c'est le dernier qui décrit
    // l'état réel, pas le premier trouvé.
    const statuts = { 10: "success", 9: "failure" };
    const v = verdictDeploiement({
      shaMaster: MASTER,
      deployments: [prod(MASTER, 10), prod(MASTER, 9)],
      statutDe: (id) => statuts[id],
    });
    expect(v.etat).toBe(ETATS.A_JOUR);
  });

  it("ne se contente pas d'un préfixe de SHA commun", () => {
    // Deux commits peuvent partager leurs 7 premiers caractères. Comparer court
    // ferait passer une production périmée pour à jour.
    const presque = MASTER.slice(0, 7) + "9".repeat(33);
    const v = verdictDeploiement({
      shaMaster: MASTER,
      deployments: [prod(presque)],
      statutDe: toujours("success"),
    });
    expect(v.etat).toBe(ETATS.MANQUANT);
  });

  it("tolère l'absence totale de déploiement sans lever", () => {
    for (const deployments of [[], undefined]) {
      const v = verdictDeploiement({ shaMaster: MASTER, deployments, statutDe: toujours(null) });
      expect(v.etat).toBe(ETATS.MANQUANT);
      expect(v.detail).toContain("aucun déploiement");
    }
  });
});

describe("messageReparation", () => {
  it("nomme le geste exact quand le déploiement manque", () => {
    // Au moment où ce message s'affiche, celui qui le lit ne sait pas encore
    // qu'un hook peut sauter un merge sans rien dire : le verdict seul ne suffit pas.
    const m = messageReparation(ETATS.MANQUANT);
    expect(m).toMatch(/Redeploy/);
    expect(m).toMatch(/hook GitHub/);
  });

  it("renvoie vers les logs quand le build a échoué, et rassure sur ce qui est servi", () => {
    const m = messageReparation(ETATS.ECHOUE);
    expect(m).toMatch(/logs/);
    expect(m).toMatch(/commit précédent/);
  });

  it("invite simplement à patienter quand c'est en cours", () => {
    expect(messageReparation(ETATS.EN_COURS)).toMatch(/relance la vérification/i);
  });

  it("ne dit rien quand tout va bien", () => {
    expect(messageReparation(ETATS.A_JOUR)).toBeNull();
  });

  it("n'emploie aucun terme que le message ne définit pas lui-même", () => {
    // Ce script est lu par un humain pressé, pas par un expert Vercel.
    for (const etat of [ETATS.MANQUANT, ETATS.ECHOUE, ETATS.EN_COURS]) {
      const m = messageReparation(etat);
      expect(m, etat).not.toMatch(/SHA|webhook|payload|CI\b/);
    }
  });
});
