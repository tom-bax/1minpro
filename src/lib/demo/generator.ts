// Moteur de devis déterministe pour la démo 1minpro.
// Transforme une description de chantier en langage naturel en un devis structuré,
// sans appel réseau ni clé API. Pur (testable), aucune dépendance à env.ts.
//
// Stratégie : détection de surface + correspondance de mots-clés sur le catalogue
// du métier (src/lib/demo/trades.ts), application des règles TVA légales
// (src/lib/tva/rules.ts) puis calcul des totaux côté code (src/types/devis.ts).

import { type DevisContenu, type LigneDevis } from "@/types/devis";
import { computeTotals } from "@/lib/devis/totals";
import {
  determineTvaRate,
  type TvaDecision,
  type TypeBatiment,
  type TypeTravaux,
} from "@/lib/tva/rules";
import { getTrade, type CatalogueItem, type Trade } from "@/lib/demo/trades";

export type DevisSource = "ai" | "demo";

export interface DemoArtisan {
  raisonSociale: string;
  metier: string;
  siret: string;
  adresse: string;
  telephone: string;
  email: string;
  assuranceDecennale: string;
}

export interface DemoClient {
  nom: string;
  adresse: string;
}

export interface DemoDevis {
  numero: string;
  date: string; // ISO yyyy-mm-dd
  source: DevisSource;
  artisan: DemoArtisan;
  client: DemoClient;
  contenu: DevisContenu;
  tva: TvaDecision;
  acomptePct: number;
  /** Vrai si plusieurs taux de TVA cohabitent dans le devis. */
  tvaMultiple: boolean;
}

export interface GenerateOptions {
  /** Raison sociale saisie par l'artisan (sinon valeur par défaut du métier). */
  entreprise?: string;
  /** Surface forcée (sinon détectée dans la description). */
  surface?: number;
  typeBatiment?: TypeBatiment;
  /** Horodatage de référence (tests : valeur fixe pour un résultat déterministe). */
  now?: Date;
  source?: DevisSource;
  /** Prix personnalisés appris de l'artisan : { refPrestation: prixHT }. */
  priceOverrides?: Record<string, number>;
}

// ── Normalisation ────────────────────────────────────────────────────────────
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** Détecte une surface en m² dans le texte (premier nombre suivi de « m² » / « m2 »). */
export function detectSurface(description: string): number | undefined {
  const m = description.toLowerCase().match(/(\d+(?:[.,]\d+)?)\s*m(?:²|2)(?![a-z0-9])/);
  if (!m) return undefined;
  const val = parseFloat(m[1].replace(",", "."));
  return Number.isFinite(val) && val > 0 ? val : undefined;
}

/** Détecte le type de bâtiment d'après des indices textuels. */
export function detectTypeBatiment(description: string): TypeBatiment {
  const n = normalize(description);
  if (/(local|bureau|commerce|commercial|entrepot|magasin|professionnel)/.test(n)) {
    return "local_professionnel";
  }
  if (/(neuf|neuve|construction|extension neuve|maison neuve|logement neuf)/.test(n)) {
    return "logement_neuf";
  }
  return "logement_existant";
}

function detectRenovation(description: string): boolean {
  const n = normalize(description);
  return /(remplace|remplacement|renov|refection|depose|ancien|vieille|vetuste|demolir|demolition|casser|abattre|abime)/.test(
    n
  );
}

/** Cherche un nombre accolé à l'un des mots-clés de l'item (« 4 fenêtres », « 6 prises »). */
function detectCount(description: string, item: CatalogueItem): number | undefined {
  const n = normalize(description);
  for (const kw of item.keywords) {
    const safe = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp("(\\d+)\\s+(?:[a-z'-]+\\s+){0,2}?" + safe);
    const m = n.match(re);
    if (m) {
      const v = parseInt(m[1], 10);
      if (Number.isFinite(v) && v > 0 && v < 1000) return v;
    }
  }
  return undefined;
}

function scoreItem(description: string, item: CatalogueItem): number {
  const n = normalize(description);
  let score = 0;
  for (const kw of item.keywords) {
    if (n.includes(kw)) score += 1;
  }
  return score;
}

interface PickedLine {
  item: CatalogueItem;
  quantite: number;
}

function quantiteFor(
  item: CatalogueItem,
  description: string,
  surface: number | undefined
): number {
  const count = detectCount(description, item);
  if (count) return count;
  if (item.surfacique && surface) {
    // Coefficient de perte standard sur les prestations surfaciques.
    return Math.max(1, Math.round(surface * 1.05));
  }
  if (item.unite === "h") {
    // Main d'œuvre : proportionnelle à la surface sinon forfait raisonnable.
    return surface ? Math.max(4, Math.round(surface * 0.4)) : item.defautQuantite ?? 8;
  }
  return item.defautQuantite ?? 1;
}

/**
 * Sélectionne les lignes du devis à partir de la description.
 * Exporté pour les tests.
 */
export function selectLines(
  trade: Trade,
  description: string,
  surface: number | undefined
): PickedLine[] {
  const reno = detectRenovation(description);

  // 1. Items correspondant à au moins un mot-clé, triés par pertinence.
  const scored = trade.catalogue
    .map((item) => ({ item, score: scoreItem(description, item) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const selected: CatalogueItem[] = scored.map((x) => x.item);
  const has = (ref: string) => selected.some((i) => i.ref === ref);

  // 2. Lignes de dépose : uniquement si le chantier évoque un remplacement.
  for (const item of trade.catalogue) {
    if (item.depose && reno && !has(item.ref)) selected.push(item);
  }

  // 3. Garantir un devis crédible : au moins 3 lignes hors dépose.
  //    On complète d'abord avec les items « base », puis, si nécessaire, avec
  //    n'importe quel item non-dépose du catalogue (ordre logique de chantier).
  const nonDeposeCount = () => selected.filter((i) => !i.depose).length;
  for (const item of trade.catalogue) {
    if (nonDeposeCount() >= 3) break;
    if (item.base && !item.depose && !has(item.ref)) selected.push(item);
  }
  for (const item of trade.catalogue) {
    if (nonDeposeCount() >= 3) break;
    if (!item.depose && !has(item.ref)) selected.push(item);
  }

  // 4. Ordonner : dépose en tête, puis ordre du catalogue (logique de chantier).
  const order = new Map(trade.catalogue.map((i, idx) => [i.ref, idx] as const));
  const ordered = [...new Set(selected)].sort((a, b) => {
    if (a.depose && !b.depose) return -1;
    if (!a.depose && b.depose) return 1;
    return (order.get(a.ref) ?? 0) - (order.get(b.ref) ?? 0);
  });

  return ordered.map((item) => ({
    item,
    quantite: quantiteFor(item, description, surface),
  }));
}

function tvaForLine(
  item: CatalogueItem,
  baseDecision: TvaDecision,
  typeBatiment: TypeBatiment
): 5.5 | 10 | 20 {
  if (item.energetique && typeBatiment === "logement_existant") return 5.5;
  return baseDecision.taux;
}

function buildNumero(now: Date, seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 10000;
  const ref = String(h).padStart(4, "0");
  // UTC, comme `toISODate` : même instant, même numéro, quelle que soit la
  // machine qui rend. Voir le commentaire de `toISODate`.
  return `DEV-${now.getUTCFullYear()}-${ref}`;
}

const DEFAULT_CLIENT: DemoClient = {
  nom: "M. et Mme Dubois",
  adresse: "12 rue des Lilas, 69003 Lyon",
};

function buildArtisan(trade: Trade, entreprise?: string): DemoArtisan {
  const nom = (entreprise?.trim() || trade.defautEntreprise).slice(0, 60);
  return {
    raisonSociale: nom,
    metier: trade.label,
    siret: "891 234 567 00018",
    adresse: "8 avenue des Artisans, 69000 Lyon",
    telephone: "04 78 00 00 00",
    email: "contact@mon-entreprise.fr",
    assuranceDecennale: "Garantie décennale n° DEC-2026-001 (exemple)",
  };
}

function titreFromTrade(trade: Trade, description: string, surface?: number): string {
  const first = description.trim().split(/[.;\n]/)[0].trim();
  const court = first.length > 0 && first.length <= 70 ? first : `${trade.label} — travaux`;
  return surface ? `${court}` : court;
}

/**
 * Génère un devis de démonstration déterministe à partir d'une description.
 * Ne lève jamais d'erreur sur une entrée non vide : renvoie toujours ≥ 3 lignes.
 */
export function buildDemoDevis(
  tradeId: string,
  description: string,
  options: GenerateOptions = {}
): DemoDevis {
  const trade = getTrade(tradeId);
  if (!trade) throw new Error(`Métier inconnu : ${tradeId}`);

  const now = options.now ?? new Date();
  const surface = options.surface ?? detectSurface(description);
  const typeBatiment = options.typeBatiment ?? detectTypeBatiment(description);

  const picked = selectLines(trade, description, surface);

  // Présence d'au moins une prestation énergétique → contexte travaux énergétiques.
  const hasEnergetique = picked.some(
    (p) => p.item.energetique && typeBatiment === "logement_existant"
  );
  const baseTravaux: TypeTravaux =
    typeBatiment === "logement_neuf"
      ? "construction_neuve"
      : "renovation_standard";

  const baseDecision = determineTvaRate({ typeBatiment, typeTravaux: baseTravaux });

  const overrides = options.priceOverrides ?? {};
  const lignesBrutes = picked.map((p) => ({
    description: p.item.designation,
    quantite: p.quantite,
    unite: p.item.unite,
    prix_unitaire_ht: overrides[p.item.ref] ?? p.item.prix_ht,
    tva: tvaForLine(p.item, baseDecision, typeBatiment),
  }));

  const { lignesWithTotals, total_ht, total_tva, total_ttc } =
    computeTotals(lignesBrutes);

  const tauxPresents = new Set(lignesWithTotals.map((l) => l.tva));

  // Décision TVA « dominante » affichée : 5,5 % si des lignes énergétiques existent.
  const displayDecision: TvaDecision = hasEnergetique
    ? determineTvaRate({
        typeBatiment: "logement_existant",
        typeTravaux: "amelioration_energetique",
      })
    : baseDecision;

  const contenu: DevisContenu = {
    titre: titreFromTrade(trade, description, surface),
    description_travaux: description.trim(),
    lignes: lignesWithTotals as LigneDevis[],
    total_ht,
    total_tva,
    total_ttc,
    conditions: buildConditions(displayDecision, tauxPresents.size > 1),
    delai_realisation: estimateDelai(total_ht),
    validite_jours: 30,
  };

  return {
    numero: buildNumero(now, tradeId + description),
    date: toISODate(now),
    source: options.source ?? "demo",
    artisan: buildArtisan(trade, options.entreprise),
    client: DEFAULT_CLIENT,
    contenu,
    tva: displayDecision,
    acomptePct: 30,
    tvaMultiple: tauxPresents.size > 1,
  };
}

// ── Helpers d'affichage ──────────────────────────────────────────────────────
/**
 * Jour civil UTC — volontairement, et pas le jour local de la machine.
 *
 * Ce devis est rendu DEUX FOIS pour le même instant : une fois par le serveur,
 * une fois par le navigateur qui l'hydrate. Avec `getFullYear/getMonth/getDate`,
 * les deux lisaient le fuseau de LEUR machine — Vercel en UTC, le visiteur chez
 * lui. Un artisan à La Réunion (UTC+4) obtenait donc une date différente de
 * celle du HTML reçu pendant quatre heures par jour, et React refusait
 * l'hydratation sans qu'aucune exécution locale ne puisse le reproduire : en
 * local, le serveur et le navigateur partagent la même machine, donc le même
 * fuseau, donc toujours la même date.
 *
 * En UTC, le même instant donne le même texte partout. Le décalage résiduel
 * pour le lecteur (au plus un jour, quelques heures par jour) porte sur la date
 * d'un devis de DÉMONSTRATION — sans valeur contractuelle, contrairement à une
 * divergence d'hydratation, qui coûte un re-rendu complet de la page.
 */
function toISODate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildConditions(decision: TvaDecision, mixte: boolean): string {
  const parts: string[] = [];
  if (mixte) {
    parts.push(
      "Plusieurs taux de TVA s'appliquent selon la nature des prestations (voir colonne TVA)."
    );
  }
  parts.push(decision.justification);
  if (decision.alerteAttestationClient) {
    parts.push(
      "Le client devra fournir l'attestation de TVA à taux réduit avant le début des travaux."
    );
  }
  parts.push(
    "Devis estimatif établi sur la base des informations communiquées ; un métré contradictoire sur site peut ajuster les quantités."
  );
  return parts.join(" ");
}

function estimateDelai(totalHt: number): string {
  if (totalHt < 1500) return "2 à 3 jours";
  if (totalHt < 5000) return "1 à 2 semaines";
  if (totalHt < 15000) return "2 à 4 semaines";
  return "4 à 8 semaines";
}

/** Construit le bloc des paramètres TVA pour le prompt IA (réutilise les règles légales). */
export function tvaContextForPrompt(description: string): {
  typeBatiment: TypeBatiment;
  decision: TvaDecision;
} {
  const typeBatiment = detectTypeBatiment(description);
  const decision = determineTvaRate({
    typeBatiment,
    typeTravaux:
      typeBatiment === "logement_neuf" ? "construction_neuve" : "renovation_standard",
  });
  return { typeBatiment, decision };
}
