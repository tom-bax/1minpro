/**
 * L'état de production correspond-il à ce qui est sur `master` ? — **pur et testable**.
 *
 * POURQUOI CE CONTRÔLE EXISTE. Le 2 août 2026, le merge d'une PR n'a déclenché
 * AUCUN déploiement de production : le hook a bien créé la préversion de la
 * branche, puis rien sur `master`. Tout avait l'air normal — PR fermée, branche
 * supprimée, `master` à jour — et le correctif n'était nulle part.
 *
 * C'est le pire genre de panne : elle ne produit aucune erreur, aucun échec de
 * build, aucune alerte. On croit avoir livré. Le seul signe est une absence, et
 * personne ne regarde une absence.
 *
 * La règle est simple et sans indulgence : **le SHA servi en production doit
 * être exactement celui de `master`**. Un déploiement d'un ANCÊTRE n'est pas un
 * demi-succès, c'est le bug ci-dessus.
 */

/** Verdicts possibles, du plus rassurant au plus urgent. */
export const ETATS = {
  A_JOUR: "a_jour",
  EN_COURS: "en_cours",
  ECHOUE: "echoue",
  MANQUANT: "manquant",
};

/**
 * @param {object} params
 * @param {string} params.shaMaster        SHA du HEAD de `master` (40 caractères).
 * @param {Array<{sha: string, environment: string, id: number}>} params.deployments
 *        Déploiements GitHub, du plus récent au plus ancien.
 * @param {(id: number) => string|null} params.statutDe
 *        État du déploiement : "success", "failure", "error", "pending"… ou `null`.
 */
export function verdictDeploiement({ shaMaster, deployments, statutDe }) {
  const production = (deployments ?? []).filter((d) => estProduction(d.environment));

  // Comparaison sur le SHA COMPLET : un préfixe court peut coïncider entre deux
  // commits, et se tromper ici ferait passer une production périmée pour à jour.
  const pourMaster = production.filter((d) => d.sha === shaMaster);

  if (pourMaster.length === 0) {
    const servi = production[0];
    return {
      etat: ETATS.MANQUANT,
      detail: servi
        ? `la production sert ${court(servi.sha)}, master est à ${court(shaMaster)}`
        : `aucun déploiement de production trouvé (master est à ${court(shaMaster)})`,
    };
  }

  // Le plus récent fait foi : un redéploiement du même commit peut succéder à
  // un échec, et c'est bien le dernier essai qui décrit l'état actuel.
  const statut = statutDe(pourMaster[0].id);

  if (statut === "success") {
    return { etat: ETATS.A_JOUR, detail: `production à jour sur ${court(shaMaster)}` };
  }
  if (statut === "failure" || statut === "error") {
    return {
      etat: ETATS.ECHOUE,
      detail: `le déploiement de ${court(shaMaster)} a échoué (${statut})`,
    };
  }
  // `pending`, `queued`, `in_progress`, ou aucun statut encore enregistré.
  return {
    etat: ETATS.EN_COURS,
    detail: `déploiement de ${court(shaMaster)} en cours (${statut ?? "sans statut"})`,
  };
}

/**
 * GitHub nomme l'environnement « Production » ou « production » selon
 * l'intégration qui le crée. Comparer sans normaliser laissait passer le cas
 * qu'on cherche précisément à détecter.
 */
function estProduction(environnement) {
  return (environnement ?? "").toLowerCase() === "production";
}

function court(sha) {
  return (sha ?? "").slice(0, 7) || "?";
}

/**
 * Le geste qui répare, selon le verdict.
 *
 * Il vit ici, avec la règle, et non dans la couche d'affichage : au moment où
 * ce message apparaît, celui qui le lit ne sait pas encore qu'un hook peut
 * sauter un merge sans rien dire. Un verdict sans geste ne sert à rien.
 */
export function messageReparation(etat) {
  if (etat === ETATS.MANQUANT) {
    return `Le hook GitHub → Vercel n'a pas déclenché de déploiement pour ce commit.
Relance-le depuis Vercel → projet → dernier déploiement → Redeploy,
ou pousse un commit sur master (une PR triviale suffit).`;
  }
  if (etat === ETATS.ECHOUE) {
    return `Le build de production a échoué. Ouvre le déploiement dans Vercel pour
lire les logs — la production sert encore le commit précédent.`;
  }
  if (etat === ETATS.EN_COURS) {
    return "Déploiement en cours : relance la vérification dans une minute.";
  }
  return null;
}
