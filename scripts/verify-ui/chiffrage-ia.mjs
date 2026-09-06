/**
 * Faut-il mesurer le chiffrage IA, et peut-on ? — **pur et testable**.
 *
 * POURQUOI CE CONTRÔLE EST DERRIÈRE UN DRAPEAU. Le chiffrage est le seul geste
 * du produit qui COÛTE de l'argent à vérifier : chaque exécution appelle
 * l'API Anthropic (≈ 0,04 $ le devis). Le brancher sur chaque `verify:ui`
 * ferait payer une facture à quiconque lance la suite, y compris pour une
 * correction de CSS. Il est donc explicite : `--avec-ia`.
 *
 * POURQUOI L'ABSENCE DE CLÉ EST UN ÉCHEC, ET NON UNE NOTE. Le drapeau dit
 * « je veux la preuve ». Sauter en silence rendrait le contrôle vert sans
 * rien mesurer — c'est précisément le défaut que ce dépôt traque partout.
 * Sans drapeau, en revanche, on ne dit rien de plus qu'un rappel : le
 * chiffrage n'est simplement pas au programme, et ça ne coûte rien.
 */

/**
 * La clé ressemble-t-elle à une clé Anthropic utilisable ?
 *
 * Heuristique ASSUMÉE — on ne peut pas savoir si une clé est valide sans
 * l'utiliser, et l'utiliser coûte de l'argent. Ce qu'on écarte, c'est le cas
 * réel et fréquent : la valeur de remplacement laissée dans `.env.local`
 * (constatée à 11 caractères, sans préfixe). Une vraie clé refusée par
 * l'API produira, elle, un échec explicite pendant le parcours.
 *
 * La valeur n'est JAMAIS journalisée, ni rendue : cette fonction ne répond
 * que par oui ou non.
 */
export function cleUtilisable(cle) {
  if (typeof cle !== "string") return false;
  const v = cle.trim();
  return v.startsWith("sk-ant-") && v.length >= 40;
}

/** `"mesure" | "non_demande" | "cle_absente"` */
export function decideChiffrageIA({ demande, cle }) {
  if (!demande) return "non_demande";
  return cleUtilisable(cle) ? "mesure" : "cle_absente";
}

/** Ce qu'il faut dire à l'utilisateur, selon la décision. Aucune valeur secrète. */
export const EXPLICATIONS = {
  non_demande: [
    "chiffrage IA non mesuré — ce contrôle appelle l'API Anthropic et coûte de l'argent",
    "      Pour le lancer :  npm run verify:ui:ia",
  ],
  cle_absente: [
    "chiffrage IA demandé mais aucune clé Anthropic utilisable",
    "      Poser ANTHROPIC_API_KEY dans .env.local (ignoré par git), puis relancer.",
    "      La valeur actuelle ne ressemble pas à une clé (`sk-ant-…`).",
  ],
};
