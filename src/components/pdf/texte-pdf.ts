import { inflateSync } from "node:zlib";

/**
 * Lit le TEXTE réellement imprimé dans un PDF produit par `@react-pdf/renderer`.
 *
 * POURQUOI. Vérifier qu'une route rend bien `%PDF-` prouve qu'un fichier est
 * sorti — rien de plus. Un PDF parfaitement valide dont il manquerait le SIRET,
 * le numéro de TVA ou la mention de pénalités serait **non conforme** (art.
 * L441-9 du Code de commerce), et passerait ce contrôle sans une alerte. Les
 * mentions sont construites par une fonction pure, testée ; mais rien ne
 * prouvait qu'elles étaient IMPRIMÉES. Une unité juste et une intégration
 * muette, c'est exactement la forme du défaut qui a rendu la facture
 * impossible à imprimer pendant des mois.
 *
 * COMMENT. `@react-pdf/renderer` compresse le contenu de page (FlateDecode) et
 * écrit le texte en chaînes hexadécimales groupées :
 *
 *     [<53> 0 <4f4e> 0 <44> 0 <45> 0 <2042> 30 <41> 90 <54494d>] TJ
 *
 * Les octets sont de l'ASCII direct (« SONDE BATIMENT ») ; les nombres
 * intercalés sont du crénage, pas du texte. On décompresse, on rassemble les
 * groupes, et on rend une chaîne cherchable.
 *
 * LIMITE ASSUMÉE : les caractères hors ASCII (accents) dépendent de l'encodage
 * de la police et ne sont pas garantis. On rend donc le texte tel quel, et
 * `contientTexte` compare sur une forme SANS accent — chercher « pénalités »
 * échouerait pour une raison qui n'a rien à voir avec la conformité.
 */

/** Tous les groupes de texte d'un flux de contenu décompressé. */
function groupesTexte(flux: string): string[] {
  const morceaux: string[] = [];
  // `[ … ] TJ` : le tableau mêle chaînes hexadécimales et crénage.
  for (const bloc of flux.matchAll(/\[([^\]]*)\]\s*TJ/g)) {
    let mot = "";
    for (const hex of bloc[1].matchAll(/<([0-9A-Fa-f]*)>/g)) {
      mot += Buffer.from(hex[1], "hex").toString("latin1");
    }
    if (mot) morceaux.push(mot);
  }
  // `(…) Tj` : forme simple, produite pour certains textes.
  for (const bloc of flux.matchAll(/\(((?:[^()\\]|\\.)*)\)\s*Tj/g)) {
    const mot = bloc[1].replace(/\\([()\\])/g, "$1");
    if (mot) morceaux.push(mot);
  }
  return morceaux;
}

/** Le texte imprimé dans le PDF, groupes séparés par une espace. */
export function extraireTexte(pdf: Buffer): string {
  const brut = pdf.toString("latin1");
  const morceaux: string[] = [];
  for (const flux of brut.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    let clair: string;
    try {
      clair = inflateSync(Buffer.from(flux[1], "latin1")).toString("latin1");
    } catch {
      // Flux non compressé (image, police) : on tente tel quel plutôt que de
      // l'ignorer — un contenu de page non compressé resterait lisible.
      clair = flux[1];
    }
    morceaux.push(...groupesTexte(clair));
  }
  return morceaux.join(" ");
}

/**
 * Comparaison indulgente : ni les accents ni les symboles ne décident de la
 * conformité d'une mention.
 *
 * MESURÉ, PAS SUPPOSÉ. Le premier jet comparait les chaînes telles quelles et
 * dénonçait la mention de pénalités comme ABSENTE de la facture. Elle y était :
 * seul le « € » manquait à l'extraction — hors ASCII, il dépend de l'encodage
 * de la police. Le contrôle accusait donc le produit d'un défaut qui était le
 * sien. Un outil de mesure qui se trompe de coupable coûte plus cher que pas
 * d'outil du tout.
 *
 * On ramène donc les deux côtés à leurs lettres et leurs chiffres. La
 * comparaison est plus lâche — « N° TVA » devient « n tva » — mais elle est
 * SYMÉTRIQUE, et elle ne ment pas.
 */
export function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** `attendu` figure-t-il dans le PDF, aux accents et symboles près ? */
export function contientTexte(pdf: Buffer, attendu: string): boolean {
  return normaliser(extraireTexte(pdf)).includes(normaliser(attendu));
}
