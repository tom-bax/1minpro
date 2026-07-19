"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { type Trade } from "@/lib/demo/trades";
import { buildDemoDevis, type DemoDevis } from "@/lib/demo/generator";
import { generateDemoDevis, resetDemoLimit } from "@/app/demo/_actions/generate";
import { euros } from "@/lib/demo/format";
import {
  appendFeedback,
  loadFeedback,
  type FeedbackAnswers,
  type FeedbackRecord,
} from "@/lib/demo/feedback";
import type { DevisContenu } from "@/types/devis";
import { fileToDemoImage, type DemoImage } from "@/lib/demo/image";
import { overridesForTrade } from "@/lib/demo/learned-prices";
import { DevisDocument } from "./devis-document";
import { CommandBar, type EditHighlight } from "./command-bar";
import { FeedbackForm } from "./feedback-form";
import { ResultsPanel } from "./results-panel";
import { TarifsPanel } from "./tarifs-panel";
import { Landing } from "./landing";

type Step = "trade" | "describe" | "generating" | "devis" | "feedback" | "thanks" | "limit";

const NO_HL: EditHighlight = { added: [], modified: [] };
const DEMO_LIMIT = 3;

const GEN_MESSAGES = [
  "Lecture de la description du chantier…",
  "Sélection des postes et prix 2025…",
  "Calcul des quantités et des totaux…",
  "Application des règles de TVA…",
  "Mise en forme du devis…",
];

let counter = 0;
function makeId(): string {
  counter += 1;
  return `fb_${Date.now().toString(36)}_${counter}`;
}

export function DemoApp() {
  const [step, setStep] = useState<Step>("trade");
  const [trade, setTrade] = useState<Trade | null>(null);
  const [entreprise, setEntreprise] = useState("");
  const [description, setDescription] = useState("");
  const [devis, setDevis] = useState<DemoDevis | null>(null);
  const [genMsg, setGenMsg] = useState(0);
  const [records, setRecords] = useState<FeedbackRecord[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [images, setImages] = useState<DemoImage[]>([]);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [showTarifs, setShowTarifs] = useState(false);
  const [usedVision, setUsedVision] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<EditHighlight>(NO_HL);
  const [remaining, setRemaining] = useState<number | null>(null);
  const genTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const hlTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const overrideCount = Object.keys(overrides).length;
  // L'accent dominant suit le THÈME choisi (maquette A/B/C) ; l'identité métier
  // reste portée par trade.color / trade.soft sur les pastilles.
  const accent = "var(--d-accent)";

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecords(loadFeedback());
  }, []);

  function chooseTrade(t: Trade) {
    setTrade(t);
    setEntreprise(t.defautEntreprise);
    setDescription("");
    setImages([]);
    setImgError(null);
    setOverrides(overridesForTrade(t.id));
    setStep("describe");
  }

  async function addImages(files: FileList | null) {
    if (!files || files.length === 0) return;
    setImgError(null);
    const slots = Math.max(0, 3 - images.length);
    const toAdd = Array.from(files).slice(0, slots);
    try {
      const processed = await Promise.all(toAdd.map((f) => fileToDemoImage(f)));
      setImages((prev) => [...prev, ...processed].slice(0, 3));
    } catch {
      setImgError("Image illisible — réessaie avec une photo JPEG/PNG.");
    }
  }

  function removeImage(i: number) {
    setImages((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function generate() {
    if (!trade) return;
    setStep("generating");
    setGenMsg(0);
    setHighlight(NO_HL);
    if (genTimer.current) clearInterval(genTimer.current);
    genTimer.current = setInterval(() => setGenMsg((m) => (m + 1) % GEN_MESSAGES.length), 600);

    const startedAt = Date.now();
    let result: DemoDevis | null = null;
    let vision = false;
    try {
      const res = await generateDemoDevis({
        tradeId: trade.id,
        description,
        entreprise,
        images: images.map((im) => ({ base64: im.base64, mediaType: im.mediaType })),
        priceOverrides: overrides,
      });
      if (res.limited || !res.devis) {
        if (genTimer.current) clearInterval(genTimer.current);
        setRemaining(0);
        setStep("limit");
        return;
      }
      result = res.devis;
      vision = res.usedVision;
      setRemaining(res.remaining);
    } catch {
      result = buildDemoDevis(trade.id, description || trade.examples[0], {
        entreprise,
        source: "demo",
        priceOverrides: overrides,
      });
    }

    const wait = Math.max(0, 2000 - (Date.now() - startedAt));
    await new Promise((r) => setTimeout(r, wait));

    if (genTimer.current) clearInterval(genTimer.current);
    setUsedVision(vision);
    setDevis(result);
    setStep("devis");
  }

  async function resetLimit() {
    await resetDemoLimit().catch(() => {});
    setRemaining(DEMO_LIMIT);
  }

  function applyEdit(next: DevisContenu, hl: EditHighlight) {
    setDevis((d) =>
      d
        ? { ...d, contenu: next, tvaMultiple: new Set(next.lignes.map((l) => l.tva)).size > 1 }
        : d
    );
    setHighlight(hl);
    if (hlTimer.current) clearTimeout(hlTimer.current);
    hlTimer.current = setTimeout(() => setHighlight(NO_HL), 2400);
  }

  function submitFeedback(answers: FeedbackAnswers, prenom: string) {
    if (!trade || !devis) return;
    const record: FeedbackRecord = {
      id: makeId(),
      createdAt: new Date().toISOString(),
      metier: trade.id,
      metierLabel: trade.label,
      prenomArtisan: prenom,
      entreprise: devis.artisan.raisonSociale,
      chantier: description || devis.contenu.description_travaux,
      montantTtc: devis.contenu.total_ttc,
      source: devis.source,
      answers,
    };
    setRecords(appendFeedback(record));
    void fetch("/api/demo/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        metier: record.metier,
        metierLabel: record.metierLabel,
        prenomArtisan: record.prenomArtisan,
        entreprise: record.entreprise,
        chantier: record.chantier,
        montantTtc: record.montantTtc,
        source: record.source,
        answers: record.answers,
      }),
    }).catch(() => {});
    setStep("thanks");
  }

  function reset(toTrade = false) {
    setDevis(null);
    setDescription("");
    setImages([]);
    setImgError(null);
    setUsedVision(false);
    setHighlight(NO_HL);
    if (toTrade) {
      setTrade(null);
      setStep("trade");
    } else {
      setStep("describe");
    }
  }

  return (
    <div className="demo-root d-page min-h-screen" data-theme="compagnon">
      {/* En-tête */}
      <header className="d-header sticky top-0 z-30 border-b border-white/10 print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <button onClick={() => reset(true)} className="flex items-center gap-2.5">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg font-display text-sm font-bold"
              style={{ backgroundColor: "var(--d-accent)", color: "var(--d-on-accent)" }}
            >
              1m
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              1minpro
            </span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
              style={{ backgroundColor: "var(--d-accent)", color: "var(--d-on-accent)" }}
            >
              démo
            </span>
          </button>

          <button
            onClick={() => setShowResults(true)}
            className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/10"
          >
            Avis · {records.length}
          </button>
        </div>
      </header>

      <main
        className={cn(
          "mx-auto print:py-0",
          step === "trade"
            ? "w-full"
            : step === "devis"
              ? "max-w-3xl px-4 py-10 pb-44"
              : "max-w-4xl px-4 py-10"
        )}
      >
        {/* ÉTAPE 1 — landing + choix métier */}
        {step === "trade" && <Landing onChoose={chooseTrade} />}

        {/* ÉTAPE 2 — description */}
        {step === "describe" && trade && (
          <div className="demo-fade-up mx-auto max-w-2xl">
            <button
              onClick={() => reset(true)}
              className="mb-5 text-sm font-medium text-stone-500 transition-colors hover:text-stone-900"
            >
              ← Changer de métier
            </button>
            <div className="mb-6 flex items-center gap-3">
              <span
                className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl ring-1 ring-black/5"
                style={{ backgroundColor: trade.soft }}
              >
                {trade.icon}
              </span>
              <div>
                <h1 className="font-display text-2xl font-bold text-stone-900">{trade.label}</h1>
                <p className="text-sm text-stone-500">{trade.pitch}</p>
              </div>
            </div>

            <div className="d-surface p-5 sm:p-6">
              <label className="mb-1 block text-sm font-semibold d-ink">
                Nom de ton entreprise
              </label>
              <input
                value={entreprise}
                onChange={(e) => setEntreprise(e.target.value)}
                className="d-input mb-3 w-full px-3.5 py-2.5 text-sm outline-none focus:ring-4 focus:ring-black/5"
              />
              <button
                onClick={() => setShowTarifs(true)}
                className="mb-5 inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50"
              >
                🧠 Mes tarifs
                {overrideCount > 0 && (
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    {overrideCount}
                  </span>
                )}
              </button>

              <label className="mb-1 block text-sm font-semibold d-ink">
                Décris le chantier
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Ex : « rénovation d’une salle de bain de 6 m²… »"
                className="d-input w-full px-3.5 py-3 text-sm outline-none focus:ring-4 focus:ring-black/5"
              />

              {/* Photo → devis */}
              <div className="mt-5">
                <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-stone-700">
                  📸 Photo du chantier
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                    style={{ backgroundColor: "var(--d-accent)", color: "var(--d-on-accent)" }}
                  >
                    Nouveau
                  </span>
                </div>
                <p className="mb-2.5 text-xs text-stone-500">
                  L’IA analyse la photo pour chiffrer. Optionnel — jusqu’à 3.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {images.map((im, i) => (
                    <div key={i} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={im.dataUrl}
                        alt={`Photo chantier ${i + 1}`}
                        className="h-20 w-20 rounded-xl object-cover ring-1 ring-stone-200"
                      />
                      <button
                        onClick={() => removeImage(i)}
                        aria-label="Retirer la photo"
                        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-stone-900 text-xs text-white hover:bg-black"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {images.length < 3 && (
                    <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-300 text-stone-400 transition-colors hover:border-stone-400 hover:text-stone-600">
                      <span className="text-xl">＋</span>
                      <span className="text-[10px]">Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          void addImages(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
                {imgError && <p className="mt-1 text-xs text-red-500">{imgError}</p>}
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 text-xs font-medium text-stone-500">
                Pas d’idée ? Touche un exemple :
              </div>
              <div className="flex flex-col gap-2">
                {trade.examples.map((ex, i) => (
                  <button
                    key={i}
                    onClick={() => setDescription(ex)}
                    className="rounded-xl border border-stone-200 bg-white/70 px-3.5 py-2.5 text-left text-xs text-stone-600 transition-colors hover:border-stone-300 hover:bg-white"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={generate}
              disabled={description.trim().length < 4 && images.length === 0}
              className={cn(
                "mt-6 w-full rounded-2xl px-4 py-4 font-display text-base font-bold text-white shadow-lg transition-all",
                description.trim().length < 4 && images.length === 0
                  ? "cursor-not-allowed opacity-40"
                  : "hover:-translate-y-0.5 hover:shadow-xl"
              )}
              style={{ backgroundColor: accent }}
            >
              Générer le devis ⚡
            </button>
          </div>
        )}

        {/* ÉTAPE 3 — génération */}
        {step === "generating" && (
          <div className="flex flex-col items-center justify-center py-28 text-center">
            <div className="relative h-16 w-16">
              <div className="absolute inset-0 animate-spin rounded-full border-4 border-stone-200" style={{ borderTopColor: accent }} />
              <div className="absolute inset-3 rounded-full" style={{ backgroundColor: trade?.soft }} />
            </div>
            <p className="mt-7 font-display text-lg font-semibold text-stone-800">
              {GEN_MESSAGES[genMsg]}
            </p>
            <p className="mt-1 text-sm text-stone-400">Quelques secondes…</p>
          </div>
        )}

        {/* ÉTAPE 4 — devis */}
        {step === "devis" && devis && trade && (
          <div className="demo-fade-up">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3 print:hidden">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-2xl font-bold text-stone-900">Ton devis.</h1>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-white"
                    style={{ backgroundColor: devis.source === "ai" ? accent : "#78716c" }}
                  >
                    {devis.source === "ai" ? "IA" : "démo"}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-stone-500">
                  {devis.contenu.lignes.length} postes ·{" "}
                  <span className="font-semibold text-stone-700">
                    {euros(devis.contenu.total_ttc)} TTC
                  </span>
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {usedVision && (
                    <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-200">
                      📸 chiffré d’après ta photo
                    </span>
                  )}
                  {overrideCount > 0 && (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                      🧠 calibré sur tes tarifs ({overrideCount})
                    </span>
                  )}
                  {remaining !== null && (
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-500 ring-1 ring-stone-200">
                      {remaining > 0
                        ? `${remaining} devis restant${remaining > 1 ? "s" : ""}`
                        : "dernier devis"}
                    </span>
                  )}
                </div>
                {images.length > 0 && (
                  <div className="mt-2 flex gap-1.5">
                    {images.map((im, i) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={i}
                        src={im.dataUrl}
                        alt={`Photo chantier ${i + 1}`}
                        className="h-12 w-12 rounded-md object-cover ring-1 ring-stone-200"
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setShowTarifs(true)}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50"
                >
                  🧠 Mes tarifs
                </button>
                <button
                  onClick={() => window.print()}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50"
                >
                  Imprimer / PDF
                </button>
                <button
                  onClick={generate}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50"
                >
                  Régénérer
                </button>
              </div>
            </div>

            <DevisDocument devis={devis} accent={accent} highlight={highlight} />

            <div className="mt-6 overflow-hidden rounded-2xl bg-[#102a43] p-5 text-white print:hidden sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-6">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#55c2c7]">
                  Ton devis est prêt
                </div>
                <div className="mt-2 font-display text-xl font-bold">
                  Passe du test à ton vrai espace de travail.
                </div>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-white/60">
                  Retrouve tes devis, ajoute tes clients, envoie le lien de signature et transforme
                  les devis acceptés en factures.
                </p>
              </div>
              <div className="mt-5 shrink-0 sm:mt-0 sm:text-right">
                <Link
                  href="/signup"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#f47a2a] px-5 py-3 text-sm font-bold text-[#102a43] transition-transform hover:-translate-y-0.5"
                >
                  Créer mon espace gratuit →
                </Link>
                <p className="mt-2 text-xs text-white/45">Sans carte bancaire</p>
              </div>
            </div>

            <div className="d-surface mt-6 flex flex-col gap-3 p-5 print:hidden sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="font-display font-bold d-ink">Qu’est-ce que tu en penses ?</div>
                <div className="text-sm d-muted">
                  30 secondes — c’est ce qui compte le plus pour nous.
                </div>
              </div>
              <button
                onClick={() => setStep("feedback")}
                className="rounded-xl px-6 py-3 font-display text-sm font-bold text-white transition-all hover:-translate-y-0.5 hover:shadow-lg"
                style={{ backgroundColor: accent }}
              >
                Donner mon avis →
              </button>
            </div>
          </div>
        )}

        {/* ÉTAPE 5 — feedback */}
        {step === "feedback" && trade && (
          <div className="demo-fade-up mx-auto max-w-2xl">
            <button
              onClick={() => setStep("devis")}
              className="mb-4 text-sm font-medium text-stone-500 transition-colors hover:text-stone-900"
            >
              ← Revoir le devis
            </button>
            <div className="d-surface p-5 sm:p-7">
              <FeedbackForm onSubmit={submitFeedback} accent={accent} />
            </div>
          </div>
        )}

        {/* ÉTAPE 6 — merci */}
        {step === "thanks" && trade && (
          <div className="demo-fade-up mx-auto max-w-lg py-16 text-center">
            <div
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl text-3xl ring-1 ring-black/5"
              style={{ backgroundColor: trade.soft }}
            >
              ✅
            </div>
            <h1 className="mt-5 font-display text-2xl font-bold text-stone-900">Merci !</h1>
            <p className="mt-2 text-stone-500">
              Ton avis est enregistré. C’est exactement ce dont on a besoin pour construire le bon outil.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="rounded-xl bg-[#0f6b78] px-6 py-3 font-display text-sm font-bold text-white transition-all hover:-translate-y-0.5 hover:shadow-lg"
              >
                Créer mon espace gratuit
              </Link>
              <button
                onClick={() => reset(false)}
                className="rounded-xl border border-stone-300 bg-white px-6 py-3 font-display text-sm font-bold text-stone-700 transition-all hover:-translate-y-0.5 hover:shadow-lg"
              >
                Tester un autre chantier
              </button>
              <button
                onClick={() => reset(true)}
                className="rounded-xl border border-stone-300 bg-white px-6 py-3 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50"
              >
                Artisan suivant
              </button>
            </div>
          </div>
        )}

        {/* ÉTAPE — limite atteinte (3 devis) */}
        {step === "limit" && (
          <div className="demo-fade-up mx-auto max-w-lg py-16 text-center">
            <div
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl text-3xl ring-1 ring-black/5"
              style={{ backgroundColor: "var(--d-surface-2)" }}
            >
              🚧
            </div>
            <h1 className="mt-5 font-display text-2xl font-bold d-ink">
              Tu as utilisé tes 3 devis de démo
            </h1>
            <p className="mt-2 d-muted">
              C’est la limite de cette démonstration. Tu as vu l’essentiel — dis-nous
              ce que tu en penses, c’est ce qui compte le plus pour nous.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="rounded-xl bg-[#0f6b78] px-6 py-3 font-display text-sm font-bold text-white transition-all hover:-translate-y-0.5 hover:shadow-lg"
              >
                Continuer avec mon espace →
              </Link>
              {devis && (
                <button
                  onClick={() => setStep("feedback")}
                  className="rounded-xl px-6 py-3 font-display text-sm font-bold text-white transition-all hover:-translate-y-0.5 hover:shadow-lg"
                  style={{ backgroundColor: accent }}
                >
                  Donner mon avis →
                </button>
              )}
              <button
                onClick={() => setShowResults(true)}
                className="rounded-xl border border-stone-300 bg-white px-6 py-3 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50"
              >
                Espace présentateur
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Barre de commande flottante (édition du devis) */}
      {step === "devis" && devis && trade && (
        <CommandBar
          tradeId={trade.id}
          contenu={devis.contenu}
          accent={accent}
          onApply={applyEdit}
        />
      )}

      {/* Panneau résultats (privé) */}
      {showResults && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/50 p-4 backdrop-blur-sm">
          <div className="mx-auto mt-8 max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
            <ResultsPanel
              records={records}
              onClose={() => setShowResults(false)}
              onReset={() => setRecords([])}
              onResetLimit={resetLimit}
            />
          </div>
        </div>
      )}

      {/* Panneau « Mes tarifs » */}
      {showTarifs && trade && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/50 p-4 backdrop-blur-sm">
          <div className="mx-auto mt-8 max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <TarifsPanel
              tradeId={trade.id}
              accent={accent}
              onClose={() => setShowTarifs(false)}
              onSaved={(o) => setOverrides(o)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
