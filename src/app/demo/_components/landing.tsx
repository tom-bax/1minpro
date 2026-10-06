"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { TRADES, type Trade } from "@/lib/demo/trades";
import { formatProPrice } from "@/lib/billing/plan";
import { buildDemoDevis } from "@/lib/demo/generator";
import { DevisDocument } from "./devis-document";

// Landing « vivante » pour 1minpro (style Compagnon) : hero produit animé,
// preuves chiffrées, déroulé, vitrine de devis, valeurs, témoignage, FAQ, CTA.

// ── Reveal au scroll ──────────────────────────────────────────────────────────
function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setSeen(true);
            io.disconnect();
          }
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={cn("reveal", seen && "is-in", className)}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

// ── Compteur animé ────────────────────────────────────────────────────────────
function Counter({ to, suffix = "", duration = 1400 }: { to: number; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [val, setVal] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting && !started.current) {
          started.current = true;
          const start = performance.now();
          const tick = (now: number) => {
            const p = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            setVal(Math.round(to * eased));
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [to, duration]);
  return (
    <span ref={ref} className="tabular-nums">
      {val}
      {suffix}
    </span>
  );
}

// ── Mot métier qui tourne dans le hero ────────────────────────────────────────
function RotatingTrade() {
  const labels = useMemo(() => TRADES.map((t) => t.label.toLowerCase()), []);
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % labels.length), 1800);
    return () => clearInterval(id);
  }, [labels.length]);
  return (
    <span key={i} className="demo-fade-up d-accent-text">
      {labels[i]}
    </span>
  );
}

/**
 * Date du devis vitrine AVANT hydratation — fixe, et c'est tout l'intérêt.
 *
 * `/demo` est une page statique : son HTML est fabriqué une fois, au
 * déploiement. Toute valeur « vivante » calculée ici serait donc figée au jour
 * du build dans le HTML servi, alors que le navigateur la recalculerait au jour
 * de la visite — c'est exactement la divergence qui cassait l'hydratation.
 *
 * Elle n'est visible que le temps de l'hydratation (et par un visiteur sans
 * JavaScript) : l'horloge réelle prend le relais dès que le composant est monté.
 * Midi UTC pour que le jour civil soit le même sous tous les fuseaux usuels.
 */
const DATE_VITRINE = new Date("2026-06-15T12:00:00Z");

/** La date ne bouge plus une fois la page montée : rien à quoi s'abonner. */
const SANS_ABONNEMENT = () => () => {};

let dateDuChargement: Date | null = null;

/**
 * L'horloge réelle, figée au premier appel.
 *
 * `useSyncExternalStore` compare les instantanés par identité et rappelle
 * `getSnapshot` à chaque rendu : rendre un `new Date()` neuf à chaque fois
 * donnerait une valeur toujours différente, donc une boucle de rendus.
 */
function dateDuJour(): Date {
  dateDuChargement ??= new Date();
  return dateDuChargement;
}

function dateFigee(): Date {
  return DATE_VITRINE;
}

export function Landing({ onChoose }: { onChoose: (t: Trade) => void }) {
  /**
   * Deux instantanés, parce que le premier rendu ne doit rien devoir à l'horloge.
   *
   * `useSyncExternalStore` est fait précisément pour ça : son troisième argument
   * est l'instantané du SERVEUR, utilisé aussi pour le premier rendu client.
   * Les deux HTML sont donc identiques et l'hydratation se passe bien ; React
   * bascule ensuite sur l'horloge réelle par un re-rendu ordinaire, et le devis
   * vitrine reporte la date du jour.
   *
   * Mesuré en production le 2026-10-06, 26 jours après le déploiement : le HTML
   * servi annonçait « Émis le 10/09/2026 · Valable jusqu'au 10/10/2026 » quand
   * le navigateur affichait « Émis le 06/10/2026 ». React jetait alors le HTML
   * reçu (erreur #418) pour tout re-rendre côté client, sur la page
   * d'acquisition et sur le réseau où ça coûte le plus cher.
   *
   * Garde-fou : `landing.test.tsx` — « rend un HTML identique quel que soit le
   * jour ». Un `useState` + `useEffect` ferait la même chose, mais c'est
   * exactement le motif que `react-hooks/set-state-in-effect` refuse, et à
   * raison : l'intention n'est pas de réagir à un événement, c'est de lire une
   * source extérieure au rendu.
   */
  const maintenant = useSyncExternalStore(SANS_ABONNEMENT, dateDuJour, dateFigee);

  // Devis d'exemple (vitrine) — moteur déterministe, instantané et fiable.
  const sample = useMemo(
    () =>
      buildDemoDevis(
        "plombier",
        "Rénovation salle de bain 6 m² : douche à l'italienne, WC suspendu, meuble vasque",
        { entreprise: "Plomberie Martin", now: maintenant }
      ),
    [maintenant]
  );

  const scrollToMetiers = () => {
    document.getElementById("metiers")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div>
      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        {/* halos chauds */}
        <div className="mx-auto grid min-w-0 max-w-6xl items-center gap-10 px-4 py-12 lg:grid-cols-2 lg:py-20">
          <div className="relative z-10 min-w-0">
            <Reveal>
              <div className="d-surface mb-5 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ backgroundColor: "var(--d-accent)" }} />
                  <span className="relative inline-flex h-2 w-2 rounded-full" style={{ backgroundColor: "var(--d-accent)" }} />
                </span>
                <span className="d-muted">L’assistant devis des artisans</span>
              </div>
            </Reveal>
            <Reveal delay={60}>
              <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight d-ink sm:text-5xl lg:text-6xl">
                Ton devis de{" "}
                <RotatingTrade />
                <br className="hidden sm:block" /> prêt en{" "}
                <span className="relative whitespace-nowrap">
                  une minute.
                  <svg className="absolute -bottom-2 left-0 w-full" height="10" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden>
                    <path d="M2 7 Q 50 2 100 6 T 198 5" stroke="var(--d-accent)" strokeWidth="3" fill="none" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>
            </Reveal>
            <Reveal delay={120}>
              <p className="mt-6 max-w-md text-lg leading-relaxed d-muted">
                Décris le chantier — ou prends une photo. 1minpro prépare un devis pro
                à partir de tes informations. Tu vérifies, ajustes et envoies.
              </p>
            </Reveal>
            <Reveal delay={180}>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  onClick={scrollToMetiers}
                  className="d-lift rounded-2xl px-7 py-4 font-display text-base font-bold text-white shadow-lg"
                  style={{ backgroundColor: "var(--d-accent)" }}
                >
                  Faire mon premier devis →
                </button>
                <span className="text-sm font-medium d-muted">
                  Gratuit · sans inscription
                </span>
              </div>
            </Reveal>
            <Reveal delay={240}>
              <div className="mt-8 flex flex-wrap items-center gap-3 text-xs d-muted sm:gap-5">
                <span className="flex items-center gap-1.5">✓ 9 métiers du BTP</span>
                <span className="flex items-center gap-1.5">✓ TVA proposée à vérifier</span>
                <span className="flex items-center gap-1.5">✓ PDF prêt à envoyer</span>
              </div>
            </Reveal>
          </div>

          {/* Visuel produit : devis qui flotte */}
          <Reveal delay={120} className="relative z-10 min-w-0">
            <div className="demo-float relative mx-auto w-full min-w-0 max-w-md">
              <div className="origin-center scale-[0.92] sm:scale-100">
                <DevisDocument devis={sample} accent="var(--d-accent)" />
              </div>
              {/* pastille "1 min" */}
              <div
                className="absolute -right-3 -top-4 flex h-16 w-16 rotate-6 flex-col items-center justify-center rounded-2xl text-white shadow-xl"
                style={{ backgroundColor: "var(--d-accent)" }}
              >
                <span className="font-display text-xl font-bold leading-none">1</span>
                <span className="text-[10px] font-semibold uppercase">min</span>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── PREUVES (compteurs) ──────────────────────────────────────────── */}
      <section className="border-y" style={{ borderColor: "var(--d-border)" }}>
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-6 px-4 py-10 sm:grid-cols-4">
          {[
            { v: 9, s: "", l: "métiers couverts" },
            { v: 1, s: " min", l: "pour un devis complet" },
            { v: 3, s: " taux", l: "de TVA gérés (5,5/10/20)" },
            { v: 100, s: " %", l: "à ton nom et tes prix" },
          ].map((stat, i) => (
            <Reveal key={i} delay={i * 80} className="text-center">
              <div className="font-display text-3xl font-bold d-accent-text sm:text-4xl">
                <Counter to={stat.v} suffix={stat.s} />
              </div>
              <div className="mt-1 text-xs font-medium d-muted">{stat.l}</div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── COMMENT ÇA MARCHE ────────────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-4 py-16">
        <Reveal className="text-center">
          <h2 className="font-display text-3xl font-bold tracking-tight d-ink">
            Trois gestes. Un devis pro.
          </h2>
          <p className="mx-auto mt-3 max-w-md d-muted">
            Aussi simple que d’expliquer le chantier à un client.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            { n: "01", icon: "🗣️", t: "Décris ou photographie", d: "Parle du chantier en langage normal, ou prends une photo. L’IA comprend." },
            { n: "02", icon: "⚡", t: "1minpro structure", d: "Postes, quantités et taux de TVA sont proposés à partir de tes informations et restent modifiables." },
            { n: "03", icon: "✍️", t: "Ajuste en parlant", d: "« Enlève la baignoire », « remise de 10 % » : le devis se met à jour en direct." },
          ].map((step, i) => (
            <Reveal key={step.n} delay={i * 100}>
              <div className="d-surface group h-full p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl text-2xl ring-1 ring-black/5" style={{ backgroundColor: "var(--d-surface-2)" }}>
                    {step.icon}
                  </span>
                  <span aria-hidden="true" className="font-display text-3xl font-bold opacity-15">{step.n}</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold d-ink">{step.t}</h3>
                <p className="mt-1.5 text-sm d-muted">{step.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── MÉTIERS (entrée dans la démo) ────────────────────────────────── */}
      <section id="metiers" className="scroll-mt-20 border-y" style={{ borderColor: "var(--d-border)", background: "var(--d-surface-2)" }}>
        <div className="mx-auto max-w-5xl px-4 py-16">
          <Reveal className="text-center">
            <div className="d-accent-text mb-2 text-sm font-bold uppercase tracking-wider">Commence ici</div>
            <h2 className="font-display text-3xl font-bold tracking-tight d-ink">Choisis ton métier</h2>
            <p className="mx-auto mt-3 max-w-md d-muted">Touche ton métier — on te fait ton premier devis tout de suite.</p>
          </Reveal>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {TRADES.map((t, i) => (
              <Reveal key={t.id} delay={i * 35}>
                <button
                  onClick={() => onChoose(t)}
                  className="d-surface d-lift group flex w-full flex-col items-start gap-2 p-4 text-left"
                >
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl ring-1 ring-black/5 transition-transform group-hover:scale-110"
                    style={{ backgroundColor: t.soft }}
                  >
                    {t.icon}
                  </span>
                  <span className="mt-1 font-display font-bold d-ink">{t.label}</span>
                  <span className="text-xs leading-snug d-muted">{t.pitch}</span>
                  <span className="mt-1 h-0.5 w-8 rounded-full transition-all duration-300 group-hover:w-12" style={{ backgroundColor: t.color }} />
                </button>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── POURQUOI (valeurs, bento) ────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-4 py-16">
        <Reveal className="text-center">
          <h2 className="font-display text-3xl font-bold tracking-tight d-ink">
            Pensé pour le terrain, pas pour les bureaux.
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <Reveal className="md:col-span-2">
            <div className="d-surface flex h-full flex-col justify-between gap-4 p-7">
              <div>
                <div className="text-3xl">⏱️</div>
                <h3 className="mt-3 font-display text-xl font-bold d-ink">2 heures de paperasse → 1 minute</h3>
                <p className="mt-2 max-w-md text-sm d-muted">
                  Le devis du soir, après le chantier, c’est fini. Tu décris, c’est chiffré.
                  Tu réponds au client avant tes concurrents.
                </p>
              </div>
            </div>
          </Reveal>
          <Reveal delay={80}>
            <div className="d-surface h-full p-7">
              <div className="text-3xl">🛡️</div>
              <h3 className="mt-3 font-display text-xl font-bold d-ink">TVA proposée, toujours vérifiable</h3>
              <p className="mt-2 text-sm d-muted">5,5 / 10 / 20 % selon le contexte renseigné. Tu gardes la validation finale.</p>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="d-surface h-full p-7">
              <div className="text-3xl">🧠</div>
              <h3 className="mt-3 font-display text-xl font-bold d-ink">Il apprend tes prix</h3>
              <p className="mt-2 text-sm d-muted">Renseigne tes tarifs une fois : tous tes devis les utilisent.</p>
            </div>
          </Reveal>
          <Reveal delay={160} className="md:col-span-2">
            <div className="d-surface flex h-full items-center gap-5 p-7">
              <div className="text-3xl">📸</div>
              <div>
                <h3 className="font-display text-xl font-bold d-ink">La photo lance le travail</h3>
                <p className="mt-1 text-sm d-muted">
                  Prends le mur, le tableau ou la salle de bain. Tu confirmes les quantités avant l’envoi.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── TÉMOIGNAGE / PROMESSE ────────────────────────────────────────── */}
      <section className="border-y" style={{ borderColor: "var(--d-border)", background: "var(--d-surface-2)" }}>
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <Reveal>
            <div className="d-accent-text text-5xl font-display leading-none">“</div>
            <p className="font-display text-2xl font-medium leading-snug d-ink sm:text-3xl">
              Un artisan devrait passer son temps sur le chantier — pas sur Excel le soir.
              1minpro, c’est le devis qui se fait pendant que tu ranges tes outils.
            </p>
            <div className="mt-6 text-sm font-semibold d-ink">L’équipe 1minpro</div>
            <div className="text-xs d-muted">Notre promesse aux artisans</div>
          </Reveal>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-3xl px-4 py-16">
        <Reveal className="text-center">
          <h2 className="font-display text-3xl font-bold tracking-tight d-ink">Questions fréquentes</h2>
        </Reveal>
        <div className="mt-8 space-y-3">
          {[
            { q: "Les prix sont-ils justes ?", a: "La démo part d’estimations indicatives par métier. Tu peux les remplacer par tes propres tarifs : ce sont eux qui doivent faire foi avant l’envoi." },
            { q: "C’est compliqué à utiliser ?", a: "Non : tu choisis ton métier, tu décris (ou photographies), tu obtiens ton devis. Tu modifies en parlant." },
            { q: "Je peux l’envoyer à mon client ?", a: "Oui : impression / PDF prêt à envoyer, avec tes mentions légales et ton acompte." },
            // Le prix vient de `plan.ts`, jamais d'une saisie ici : cette FAQ
            // annoncait « 29 € HT » en dur — un montant qui n'a jamais existe
            // cote Stripe. C'est exactement le defaut que la source unique de
            // verite devait fermer, et il avait survecu dans ce coin de page.
            { q: "Ça coûte combien ?", a: `La démo et le plan de démarrage sont gratuits. Le plan Pro est affiché à ${formatProPrice()}, sans engagement.` },
          ].map((item, i) => (
            <Reveal key={i} delay={i * 60}>
              {/* Padding sur le <summary>, jamais sur le <details> : seul le
                  <summary> est cliquable. Sur <details>, les 16 px de pourtour
                  étaient une bande morte — au doigt, on visait la question et
                  rien ne s'ouvrait. */}
              <details className="d-surface group [&_summary]:cursor-pointer">
                <summary className="flex items-center justify-between gap-4 p-4 font-semibold d-ink marker:content-['']">
                  {item.q}
                  <span className="d-accent-text text-xl transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mx-4 mb-4 text-sm d-muted">{item.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── CTA FINAL ────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-4 pb-20">
        <Reveal>
          <div
            className="relative overflow-hidden rounded-3xl px-6 py-14 text-center text-white sm:px-12"
            style={{ background: "var(--d-ink)" }}
          >
            <h2 className="relative font-display text-3xl font-bold sm:text-4xl">
              Ton prochain devis t’attend.
            </h2>
            <p className="relative mx-auto mt-3 max-w-md text-white/80">
              Une minute, c’est tout ce que ça prend. Essaie avec un vrai chantier à toi.
            </p>
            <button
              onClick={scrollToMetiers}
              className="relative mt-7 rounded-2xl bg-white px-8 py-4 font-display text-base font-bold transition-transform hover:-translate-y-0.5"
              style={{ color: "var(--d-accent)" }}
            >
              Faire mon devis maintenant →
            </button>
          </div>
        </Reveal>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────────── */}
      <footer className="border-t" style={{ borderColor: "var(--d-border)" }}>
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm d-muted sm:flex-row">
          <span className="font-display font-bold d-ink">1minpro</span>
          <span>Le devis pro des artisans, en une minute.</span>
          <span>© 2026 · Démo</span>
        </div>
      </footer>
    </div>
  );
}
