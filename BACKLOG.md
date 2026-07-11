# BACKLOG — 1minpro MVP

Items petits (≤ ~1 h), ordonnés pour livrer de la valeur **vérifiable à chaque merge**.
Cocher au fur et à mesure. Règle : jamais de merge rouge. Réf. périmètre : [`SPEC.md`](SPEC.md).

Légende : `[ ]` à faire · `[~]` en cours · `[x]` fait · `⛔` bloqué (voir `lessons.md`).

## Lot A — Consolider l'existant (4 PR ouvertes, CI verte)
- [x] **A1** — Tokens de marque : **OK en prod** (note vault périmée). `globals.css` @theme + déjà shippé sur `master` + CI verte. Voir `lessons.md`.
- [x] **A2** — #25 (observations de prix) mergé, branche supprimée.
- [x] **A3** — #26 (Sentry) mergé (pas de conflit `DEPLOYMENT.md`, lignes disjointes).
- [x] **A4** — #27 (4 stats dashboard) mergé.
- [x] **A5** — #28 (import « TES prix ») mergé. `master` vert : 127 tests, tsc/lint 0.

## Lot B — First-run flow (feature MVP #1, cœur du wedge)
- [x] **B1** — `src/lib/onboarding.ts` (pur, 5 tests) + `onboarding-server.ts` (`getOnboardingStatus`).
- [x] **B2** — Page `/app/demarrer` : checklist 3 étapes + barre de progression + CTA.
- [x] **B3** — Garde-fou non bloquant sur `/app/devis/nouveau` (bannière `context="generation"`).
- [x] **B4** — Entrée sidebar « Démarrer » (via layout) tant que l'onboarding n'est pas complet.
- [x] **B5** — Nudge dashboard (bannière `context="dashboard"`, composant réutilisé).

## Lot C — Qualité du wedge & coût
- [x] **C1** — Catalogue contextuel : `filterPrestationsByContext` (pur, 7 tests, stemming pluriel,
  fallback anti-agressif) câblé dans `generate.ts`. N'injecte que les prestations pertinentes.

## Lot D — Verrouillage MVP
- [x] **D1** — Master vert : 139 tests, `tsc`/lint 0, **CI `quality` verte** (build inclus) sur chaque commit mergé.
- [~] **D2** — Smoke test **de bout en bout** : requiert les identifiants prod (Supabase/Anthropic) — le `.env.local` local est en placeholders, l'agent **ne peut pas** le faire. Checklist manuelle fournie au rapport ; Vercel déploie une preview à chaque push.
- [x] **D3** — `README` pointe SPEC/BACKLOG/lessons/docs ; `docs/DEPLOYMENT.md` liste 004/005/006 + vérif.

## Lot E — Activation first-run & finitions
- [x] **E1** — Redirect first-run : un compte vierge (`doneCount === 0`) est routé de `/app`
  vers `/app/demarrer` — le flow s'auto-déclenche pour tout nouvel artisan (signup/magic link/Google).
- [x] **E2** — Fix bug UI : `abonnement/page.tsx` `bg-primary/10/40` (classe invalide) → `bg-primary/10`.

## Lot F — Durcissement & guide go-live
- [x] **F1** — `getOnboardingStatus` mémoïsé (`cache()` React) : plus de requêtes dupliquées layout↔page.
- [x] **F2** — Messages d'erreur import : IA-malformée vs service indispo distingués ; erreurs DB brutes non renvoyées au client.
- [x] **F3** — `docs/GO-LIVE.md` : checklist prod pas-à-pas (SQL consolidé 004/005/006, env Vercel, smoke-test end-to-end mappé sur la DoD, rollback).

## Lot G — Acquisition / positionnement landing
- [x] **G1** — Landing repositionnée sur le **wedge** : hero + SEO/OG/JSON-LD mènent avec
  « devis IA calibré sur tes prix » (le moat) + contraste « pas une bibliothèque générique » ;
  « 1 minute » / vitesse rétrogradés en support. Reste de la landing déjà cohérent (non touché).

## Lot H — Freemium-entonnoir (Pari 1 monétisation)
- [x] **H1** — Offre gratuite = **3 devis IA / mois** (compteur mensuel calendaire, auto-reset)
  + **2 modifications IA / devis** ; Pro (`active`) = illimité. Décidé par Tom (2026-07-10).
- [x] **H2** — Logique pure : `FREE_DEVIS_PER_MONTH`, `FREE_MODIFS_PER_DEVIS`, `canCreateDevis`
  (mensuel), `canModifyDevis`. 14 tests.
- [x] **H3** — Gating : `generate.ts` (compteur mensuel) ; route chat (bloque l'*apply* au-delà
  de 2 modifs, avant l'appel Anthropic ; aperçus/questions libres). Ownership vérifié avant.
- [x] **H4** — Copie : tarifs (« 3 devis/mois », « 2 modifs/devis », plan « Gratuit »),
  page abonnement (compteur mensuel + libellés), `planLabel` → « Gratuit ».

## Lot I — Instrumentation du flywheel (R2/R3)
- [x] **I1** — `computePrixEditStats` (pur, 6 tests) : taux d'édition des prix + écart moyen +
  **tendance** (récent vs début). Tuile dashboard « Prix corrigés vs l'IA » enrichie avec la
  tendance (« ↓ l'IA apprend tes prix »). Le 1ᵉʳ cadran du flywheel, lisible dès les 1ers devis.

> Après MVP (post-DoD) : abstraction « métier-pack », paiement d'acompte en ligne, Factur-X,
> assistant vocal (cf. mémoire).

## 💡 Idées (backlog long terme — ne pas entamer avant validation R1/R2)
- **Assistant vocal « appel → devis »** (idée Tom, 2026-07-10) : agent IA qui **répond au
  client à la place de l'artisan** quand il est sur chantier, donne une **fourchette sur SES
  prix** (via catalogue), et **retranscrit l'appel en lead structuré + devis pré-rempli**.
  3e input du moteur (après texte/photo) = un simple *adapter d'entrée*. Arme d'acquisition +
  rétention. Livrer progressivement : v0 missed-call→SMS, v1 transcription messagerie, v2 voix
  temps réel. Garde-fous : fourchettes only (jamais de devis ferme), annonce RGPD, feature Pro.
