// Édition de devis en langage naturel pour la démo.
// Réutilise l'infra produit existante : CHAT_TOOLS (outils Anthropic) et
// applyToolOps (réducteur pur qui applique les opérations et recalcule les totaux).
//
// Deux chemins :
//   - IA (server action) : Claude comprend la phrase et émet des tool_use.
//   - Repli déterministe (ce fichier) : parseur de commandes FR fréquentes,
//     pour que le chat fonctionne SANS clé API ni réseau. Pur et testable.

import type { DevisContenu, LigneDevis } from "@/types/devis";
import { TVA_RATES } from "@/types/devis";
import { applyToolOps } from "@/lib/ai/chat/diff-engine";
import { getTrade, type CatalogueItem } from "@/lib/demo/trades";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ToolOp {
  tool: string;
  input: Record<string, unknown>;
}

export interface ChatEditResult {
  /** Devis après application (inchangé si rien compris). */
  contenu: DevisContenu;
  /** Réponse en langage naturel à afficher dans le chat. */
  reply: string;
  /** Opérations appliquées (pour affichage / debug). */
  ops: ToolOp[];
  /** Vrai si au moins une opération a été comprise et appliquée. */
  applied: boolean;
}

// ── Normalisation ────────────────────────────────────────────────────────────
function norm(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

const STOP = new Set([
  "le", "la", "les", "l", "de", "des", "du", "un", "une", "ma", "mon", "mes",
  "au", "aux", "a", "et", "ou", "ce", "cette", "ligne", "poste", "pour", "sur",
  "the", "ainsi", "que", "qui", "avec",
]);

function wordsOf(s: string): string[] {
  return norm(s)
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/[\s'-]+/)
    .filter(Boolean);
}

function tokens(s: string): string[] {
  return wordsOf(s).filter(
    (t) => t.length >= 2 && !STOP.has(t) && !/^\d+$/.test(t)
  );
}

/** Deux mots correspondent : égaux, ou l'un préfixe de l'autre (gère les pluriels). */
function wordMatch(token: string, word: string): boolean {
  if (token === word) return true;
  const short = token.length <= word.length ? token : word;
  const long = short === token ? word : token;
  return short.length >= 4 && long.startsWith(short);
}

function overlapScore(phraseTokens: string[], hayWords: string[]): number {
  let score = 0;
  for (const t of phraseTokens) if (hayWords.some((w) => wordMatch(t, w))) score += 1;
  return score;
}

/** Index de la ligne dont la désignation correspond le mieux à la phrase. */
export function findLineIndex(lignes: LigneDevis[], phrase: string): number {
  const phraseTokens = tokens(phrase);
  if (phraseTokens.length === 0) return -1;
  let best = -1;
  let bestScore = 0;
  lignes.forEach((l, i) => {
    const score = overlapScore(phraseTokens, wordsOf(l.description));
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return bestScore > 0 ? best : -1;
}

/** Meilleur item du catalogue métier correspondant à la phrase. */
export function findCatalogueItem(
  tradeId: string,
  phrase: string
): CatalogueItem | undefined {
  const trade = getTrade(tradeId);
  if (!trade) return undefined;
  const phraseTokens = tokens(phrase);
  if (phraseTokens.length === 0) return undefined;
  let best: CatalogueItem | undefined;
  let bestScore = 0;
  for (const item of trade.catalogue) {
    const hayWords = wordsOf(item.designation + " " + item.keywords.join(" "));
    const score = overlapScore(phraseTokens, hayWords);
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return bestScore > 0 ? best : undefined;
}

function firstNumber(s: string): number | undefined {
  const m = norm(s).match(/(\d+(?:[.,]\d+)?)/);
  if (!m) return undefined;
  const v = parseFloat(m[1].replace(",", "."));
  return Number.isFinite(v) ? v : undefined;
}

function nearestTva(n: number): LigneDevis["tva"] | undefined {
  return (TVA_RATES as readonly number[]).includes(n)
    ? (n as LigneDevis["tva"])
    : undefined;
}

/** Taux de TVA dominant des lignes actuelles (pour caler une nouvelle ligne). */
function dominantTva(lignes: LigneDevis[]): LigneDevis["tva"] {
  const counts = new Map<number, number>();
  for (const l of lignes) counts.set(l.tva, (counts.get(l.tva) ?? 0) + 1);
  let best: LigneDevis["tva"] = 10;
  let bestC = 0;
  for (const [t, c] of counts) {
    if (c > bestC) {
      bestC = c;
      best = t as LigneDevis["tva"];
    }
  }
  return best;
}

interface ParsedClause {
  op?: ToolOp;
  note: string; // confirmation lisible
}

// ── Parseur d'une clause ──────────────────────────────────────────────────────
function parseClause(
  clause: string,
  lignes: LigneDevis[],
  tradeId: string
): ParsedClause | null {
  const n = norm(clause);
  if (n.trim().length < 2) return null;

  // 1. TVA
  if (/\btva\b/.test(n)) {
    const num = firstNumber(n.replace(/\bba\s?13\b/g, "")); // évite "BA13"
    const taux = num != null ? nearestTva(num) : undefined;
    if (taux) {
      return {
        op: { tool: "change_tva_rate", input: { scope: "all", taux, base_juridique: "CGI", justification: `TVA passée à ${taux}%` } },
        note: `TVA passée à ${taux}% sur tout le devis.`,
      };
    }
    return { note: "Quel taux de TVA ? (5,5 · 10 · 20)" };
  }

  // 2. Remise
  if (/\b(remise|rabais|ristourne|geste|reduction|reduc)\b/.test(n)) {
    const pct = n.match(/(\d+(?:[.,]\d+)?)\s*%/);
    const eur = n.match(/(\d+(?:[.,]\d+)?)\s*(?:€|euros?|eur)/);
    if (pct) {
      const value = parseFloat(pct[1].replace(",", "."));
      return {
        op: { tool: "apply_discount", input: { scope: "global", type: "pct", value, justification: "Remise commerciale" } },
        note: `Remise de ${value}% appliquée sur l'ensemble du devis.`,
      };
    }
    if (eur) {
      const value = parseFloat(eur[1].replace(",", "."));
      return {
        op: { tool: "apply_discount", input: { scope: "global", type: "montant", value, justification: "Remise commerciale" } },
        note: `Remise de ${value} € répartie sur le devis.`,
      };
    }
    return { note: "Quelle remise ? (ex. « 10 % » ou « 150 € »)" };
  }

  // 3. Validité / délai
  if (/\bvalidit/.test(n)) {
    const num = firstNumber(n);
    if (num) {
      return {
        op: { tool: "update_conditions", input: { validite_jours: Math.round(num) } },
        note: `Validité du devis portée à ${Math.round(num)} jours.`,
      };
    }
  }
  if (/\bdelai\b/.test(n)) {
    const after = clause.replace(/.*d[ée]lai\s*(de\s*|:)?/i, "").trim();
    if (after.length >= 2) {
      return {
        op: { tool: "update_conditions", input: { delai_realisation: after } },
        note: `Délai de réalisation mis à jour : « ${after} ».`,
      };
    }
  }

  // 4. Suppression
  if (/\b(enleve|enlever|supprime|supprimer|retire|retirer|vire|virer|ote|oter|enleves)\b/.test(n)) {
    const phrase = clause.replace(/.*\b(enleve|enlever|supprime|supprimer|retire|retirer|vire|virer|ote|oter)\b/i, "");
    const idx = findLineIndex(lignes, phrase);
    if (idx >= 0) {
      return {
        op: { tool: "remove_line", input: { line_index: idx, raison: "Demande client" } },
        note: `Ligne supprimée : « ${lignes[idx].description} ».`,
      };
    }
    return { note: "Quelle ligne enlever ? Donne un mot du libellé (ex. « la baignoire »)." };
  }

  // 5. Modification prix : « le prix de X à N », « X à N € »
  if (/\bprix\b/.test(n) && /\d/.test(n)) {
    const idx = findLineIndex(lignes, clause.replace(/prix|\bde\b|\ba\b/gi, " "));
    const m = n.match(/(?:a|à|de)\s*(\d+(?:[.,]\d+)?)\s*(?:€|euros?|eur)?\s*$/) || n.match(/(\d+(?:[.,]\d+)?)\s*(?:€|euros?|eur)/);
    const prix = m ? parseFloat(m[1].replace(",", ".")) : undefined;
    if (idx >= 0 && prix != null) {
      return {
        op: { tool: "modify_line", input: { line_index: idx, prix_unitaire_ht: prix } },
        note: `Prix unitaire de « ${lignes[idx].description} » fixé à ${prix} € HT.`,
      };
    }
  }

  // 6. Modification quantité : « passe X à N », « mets N X », « X à N »
  if (/\b(passe|passer|change|changer|modifie|modifier|mets|met|metre|quantite|qte)\b/.test(n)) {
    const idx = findLineIndex(lignes, clause);
    const num = firstNumber(n);
    if (idx >= 0 && num != null) {
      return {
        op: { tool: "modify_line", input: { line_index: idx, quantite: num } },
        note: `Quantité de « ${lignes[idx].description} » fixée à ${num}.`,
      };
    }
  }

  // 7. Ajout depuis le catalogue
  if (/\b(ajoute|ajouter|rajoute|rajouter|pose|poser|installe|installer|met|mets|ajout)\b/.test(n)) {
    const phrase = clause.replace(/.*\b(ajoute|ajouter|rajoute|rajouter|pose|poser|installe|installer|met|mets)\b/i, "");
    const item = findCatalogueItem(tradeId, phrase);
    if (item) {
      const num = firstNumber(phrase);
      const quantite = num != null && num > 0 ? num : item.defautQuantite ?? 1;
      const tva: LigneDevis["tva"] = item.energetique && dominantTva(lignes) === 10 ? 5.5 : dominantTva(lignes);
      return {
        op: {
          tool: "add_line",
          input: {
            description: item.designation,
            quantite,
            unite: item.unite,
            prix_unitaire_ht: item.prix_ht,
            tva,
            position: -1,
          },
        },
        note: `Ajouté : ${quantite} ${item.unite} — « ${item.designation} » à ${item.prix_ht} € HT.`,
      };
    }
    return { note: "Je n'ai pas trouvé cette prestation au catalogue de ce métier. Reformule (ex. « ajoute 2 prises »)." };
  }

  return null;
}

const HELP =
  "Je n'ai pas saisi. Essaie par exemple : « enlève la baignoire », " +
  "« ajoute 2 prises », « remise de 10 % », « passe tout en TVA 20 », " +
  "« le prix du WC à 590 », « validité 45 jours ».";

/**
 * Applique une instruction en langage naturel (repli déterministe, sans IA).
 * Découpe en clauses (et / , / puis) et applique chaque opération comprise.
 * Ne lève jamais d'erreur : renvoie le devis inchangé + un message d'aide si rien compris.
 */
export function applyNaturalEdit(
  contenu: DevisContenu,
  message: string,
  tradeId: string
): ChatEditResult {
  const clauses = message
    .split(/\bet\b|,|;|\bpuis\b/i)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);

  const ops: ToolOp[] = [];
  const notes: string[] = [];
  const pending: string[] = [];

  // On applique séquentiellement : les index de lignes restent valides car on
  // recalcule l'état après chaque opération (les suppressions décalent les index).
  let current = contenu;
  for (const clause of clauses.length ? clauses : [message]) {
    const parsed = parseClause(clause, current.lignes, tradeId);
    if (!parsed) continue;
    if (parsed.op) {
      current = applyToolOps(current, [parsed.op]);
      ops.push(parsed.op);
      notes.push(parsed.note);
    } else {
      pending.push(parsed.note);
    }
  }

  if (ops.length === 0) {
    return {
      contenu,
      reply: pending.length ? pending.join(" ") : HELP,
      ops: [],
      applied: false,
    };
  }

  const delta = current.total_ttc - contenu.total_ttc;
  const deltaStr =
    Math.abs(delta) >= 0.005
      ? ` Nouveau total : ${current.total_ttc.toFixed(2)} € TTC (${delta > 0 ? "+" : ""}${delta.toFixed(2)} €).`
      : "";

  return {
    contenu: current,
    reply: notes.join(" ") + deltaStr + (pending.length ? " " + pending.join(" ") : ""),
    ops,
    applied: true,
  };
}

/** System prompt pour le chemin IA (édition conversationnelle). */
export function buildChatSystemPrompt(
  tradeLabel: string,
  contenu: DevisContenu
): string {
  const lignesStr = contenu.lignes
    .map(
      (l, i) =>
        `[${i}] ${l.description} — ${l.quantite} ${l.unite} × ${l.prix_unitaire_ht}€ HT, TVA ${l.tva}%`
    )
    .join("\n");

  return `Tu es l'assistant d'un artisan ${tradeLabel}. Tu modifies SON devis en langage naturel, à sa demande, via les outils fournis.

## DEVIS ACTUEL
Titre : ${contenu.titre}
Lignes (index entre crochets) :
${lignesStr}
Total : ${contenu.total_ht}€ HT / ${contenu.total_ttc}€ TTC

## RÈGLES
1. Utilise les outils (add_line, remove_line, modify_line, apply_discount, change_tva_rate, update_conditions) pour appliquer les changements. Tu peux en enchaîner plusieurs.
2. Prix réalistes France 2025 cohérents avec le métier. Ne calcule jamais les totaux (recalcul automatique côté serveur).
3. TVA : 10% rénovation logement existant, 5,5% amélioration énergétique (isolation, PAC…), 20% neuf/local pro. Cite la base si tu changes le taux.
4. Réponds TOUJOURS par une phrase courte en français confirmant ce que tu as fait (en plus des appels d'outils).
5. Si la demande est ambiguë, pose une question brève au lieu de deviner.`;
}
