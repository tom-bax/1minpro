import { titre, ok, ko, info, detail } from "./navigateur.mjs";

/**
 * En-têtes de sécurité RÉELLEMENT servis.
 *
 * POURQUOI MESURER PLUTÔT QUE LIRE LA CONFIG. Un `headers()` mal placé dans
 * `next.config.ts`, un `source` qui ne correspond à rien, un wrapper qui écrase
 * la valeur : la configuration a l'air juste et rien n'arrive au navigateur.
 * L'absence d'en-tête ne casse aucune page — c'est précisément pourquoi elle
 * peut durer des mois sans être vue. La vérification en production a d'ailleurs
 * montré qu'AUCUN n'était posé, alors que personne ne les croyait absents.
 *
 * Le contrôle porte sur les routes qui comptent : la page publique de devis
 * porte les boutons « Accepter » et « Refuser », donc un engagement.
 */

/** Ce qu'on exige, et sur quoi. */
const ATTENDUS = {
  "content-security-policy": /frame-ancestors\s+'none'/,
  "x-frame-options": /^DENY$/i,
  "x-content-type-options": /^nosniff$/i,
  "referrer-policy": /strict-origin-when-cross-origin/,
  "permissions-policy": /camera=\(\)/,
};

const CHEMINS = [
  { chemin: "/", quoi: "landing" },
  { chemin: "/devis/jeton-inexistant", quoi: "devis partagé (accepter / refuser)" },
  { chemin: "/login", quoi: "connexion" },
];

export async function auditEntetes(base) {
  titre("En-têtes de sécurité");
  let echecs = 0;

  for (const { chemin, quoi } of CHEMINS) {
    try {
      const res = await fetch(base + chemin, { redirect: "manual" });
      const manquants = Object.entries(ATTENDUS).filter(([nom, motif]) => {
        const valeur = res.headers.get(nom);
        return !valeur || !motif.test(valeur);
      });

      if (manquants.length) {
        echecs++;
        ko(`${quoi} — ${chemin}`);
        manquants.forEach(([nom]) =>
          detail(`${nom} : ${res.headers.get(nom) ?? "absent"}`)
        );
      } else {
        ok(`${quoi} — ${Object.keys(ATTENDUS).length} en-têtes conformes`);
      }
    } catch (e) {
      echecs++;
      ko(`${quoi} — ${chemin} : ${e.message.split("\n")[0]}`);
    }
  }

  if (echecs === 0) {
    info("aucune page ne peut être encadrée par un site tiers (clickjacking)");
  }
  return echecs;
}
