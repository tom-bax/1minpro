// Modèle de capture des retours artisans pour la démo.
// Objectif : 5 questions courtes → des avis comparables entre 5 artisans.
// Stockage : localStorage (zéro config) + POST best-effort vers /api/demo/feedback.

export interface FeedbackChoice {
  value: string;
  label: string;
}

export interface FeedbackQuestion {
  id: keyof FeedbackAnswers;
  question: string;
  hint?: string;
  type: "rating" | "choice" | "text";
  choices?: FeedbackChoice[];
  required?: boolean;
}

export interface FeedbackAnswers {
  /** Crédibilité du devis généré (1 à 5). */
  credibilite: number | null;
  /** Justesse des prix proposés. */
  justessePrix: string | null;
  /** Temps habituel pour faire un devis aujourd'hui. */
  tempsActuel: string | null;
  /** Prix mensuel que l'artisan serait prêt à payer. */
  prixAbo: string | null;
  /** Recommanderait l'outil à un confrère. */
  recommande: string | null;
  /** Ce qui manque pour l'utiliser dès demain (verbatim). */
  manque: string;
}

export interface FeedbackRecord {
  id: string;
  createdAt: string; // ISO
  metier: string;
  metierLabel: string;
  prenomArtisan: string;
  entreprise: string;
  /** Description du chantier testé. */
  chantier: string;
  /** Montant TTC du devis généré (contexte). */
  montantTtc: number;
  source: "ai" | "demo";
  answers: FeedbackAnswers;
}

export const EMPTY_ANSWERS: FeedbackAnswers = {
  credibilite: null,
  justessePrix: null,
  tempsActuel: null,
  prixAbo: null,
  recommande: null,
  manque: "",
};

export const FEEDBACK_QUESTIONS: FeedbackQuestion[] = [
  {
    id: "credibilite",
    type: "rating",
    required: true,
    question: "Ce devis te paraît-il crédible et utilisable tel quel ?",
    hint: "1 = inutilisable · 5 = je l'enverrais à mon client",
  },
  {
    id: "justessePrix",
    type: "choice",
    required: true,
    question: "Les prix proposés sont-ils proches de tes tarifs réels ?",
    choices: [
      { value: "trop_bas", label: "Trop bas" },
      { value: "un_peu_bas", label: "Un peu bas" },
      { value: "justes", label: "Justes" },
      { value: "un_peu_hauts", label: "Un peu hauts" },
      { value: "trop_hauts", label: "Trop hauts" },
    ],
  },
  {
    id: "tempsActuel",
    type: "choice",
    required: true,
    question: "Combien de temps te prend un devis comme ça aujourd'hui ?",
    choices: [
      { value: "moins_15", label: "< 15 min" },
      { value: "15_30", label: "15–30 min" },
      { value: "30_60", label: "30–60 min" },
      { value: "1_2h", label: "1–2 h" },
      { value: "plus_2h", label: "> 2 h" },
    ],
  },
  {
    id: "prixAbo",
    type: "choice",
    required: true,
    question: "Combien serais-tu prêt à payer par mois pour cet outil ?",
    hint: "La vraie question : est-ce que ça vaut un abonnement ?",
    choices: [
      { value: "0", label: "Rien (0 €)" },
      { value: "9_19", label: "9–19 €" },
      { value: "20_39", label: "20–39 €" },
      { value: "40_69", label: "40–69 €" },
      { value: "70_plus", label: "70 € et +" },
    ],
  },
  {
    id: "recommande",
    type: "choice",
    required: true,
    question: "Le recommanderais-tu à un confrère artisan ?",
    choices: [
      { value: "oui", label: "Oui, sûr" },
      { value: "peut_etre", label: "Peut-être" },
      { value: "non", label: "Non" },
    ],
  },
  {
    id: "manque",
    type: "text",
    question: "Qu'est-ce qui manque pour que tu l'utilises dès demain ?",
    hint: "Le plus important : sois franc, c'est ce qui fait avancer le produit.",
  },
];

export const PRIX_ABO_VALEUR: Record<string, number> = {
  "0": 0,
  "9_19": 14,
  "20_39": 29,
  "40_69": 54,
  "70_plus": 80,
};

export function answersComplete(a: FeedbackAnswers): boolean {
  return (
    a.credibilite != null &&
    a.justessePrix != null &&
    a.tempsActuel != null &&
    a.prixAbo != null &&
    a.recommande != null
  );
}

// ── Persistance locale ────────────────────────────────────────────────────────
const STORAGE_KEY = "1minpro_demo_feedback_v1";

export function loadFeedback(): FeedbackRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FeedbackRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveFeedback(records: FeedbackRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    /* quota ou mode privé : on ignore, l'export reste possible en mémoire */
  }
}

export function appendFeedback(record: FeedbackRecord): FeedbackRecord[] {
  const all = [...loadFeedback(), record];
  saveFeedback(all);
  return all;
}

export function clearFeedback(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

// ── Export CSV ───────────────────────────────────────────────────────────────
const CSV_HEADERS = [
  "date",
  "metier",
  "prenom",
  "entreprise",
  "chantier",
  "montant_ttc",
  "source",
  "credibilite_sur_5",
  "justesse_prix",
  "temps_actuel",
  "prix_abo_mensuel",
  "recommande",
  "ce_qui_manque",
] as const;

function csvCell(v: string | number): string {
  const s = String(v ?? "");
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(records: FeedbackRecord[]): string {
  const lines = [CSV_HEADERS.join(";")];
  for (const r of records) {
    lines.push(
      [
        r.createdAt,
        r.metierLabel,
        r.prenomArtisan,
        r.entreprise,
        r.chantier,
        r.montantTtc,
        r.source,
        r.answers.credibilite ?? "",
        r.answers.justessePrix ?? "",
        r.answers.tempsActuel ?? "",
        r.answers.prixAbo ?? "",
        r.answers.recommande ?? "",
        r.answers.manque,
      ]
        .map(csvCell)
        .join(";")
    );
  }
  return lines.join("\n");
}

// ── Synthèse agrégée (pour le panneau résultats de Tom) ──────────────────────
export interface FeedbackSummary {
  total: number;
  credibiliteMoyenne: number | null;
  prixAboMoyen: number | null;
  recommandentOui: number;
  recommandentNon: number;
  prixTropBas: number;
  prixJustes: number;
  prixTropHauts: number;
}

export function summarize(records: FeedbackRecord[]): FeedbackSummary {
  const total = records.length;
  if (total === 0) {
    return {
      total: 0,
      credibiliteMoyenne: null,
      prixAboMoyen: null,
      recommandentOui: 0,
      recommandentNon: 0,
      prixTropBas: 0,
      prixJustes: 0,
      prixTropHauts: 0,
    };
  }
  const cred = records
    .map((r) => r.answers.credibilite)
    .filter((v): v is number => v != null);
  const abo = records
    .map((r) => (r.answers.prixAbo ? PRIX_ABO_VALEUR[r.answers.prixAbo] : null))
    .filter((v): v is number => v != null);

  const avg = (arr: number[]) =>
    arr.length ? Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10 : null;

  return {
    total,
    credibiliteMoyenne: avg(cred),
    prixAboMoyen: avg(abo),
    recommandentOui: records.filter((r) => r.answers.recommande === "oui").length,
    recommandentNon: records.filter((r) => r.answers.recommande === "non").length,
    prixTropBas: records.filter((r) =>
      ["trop_bas", "un_peu_bas"].includes(r.answers.justessePrix ?? "")
    ).length,
    prixJustes: records.filter((r) => r.answers.justessePrix === "justes").length,
    prixTropHauts: records.filter((r) =>
      ["trop_hauts", "un_peu_hauts"].includes(r.answers.justessePrix ?? "")
    ).length,
  };
}
