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
- [ ] **C1** — Catalogue contextuel : filtrer les prestations par mots-clés du chantier
  avant `buildSystemPromptPlaquiste()` (pur + tests, fallback « tout si < 2 »). Gain -40/-60 % tokens système. *(source : conseil vault 2026-07-10)*

## Lot D — Verrouillage MVP
- [ ] **D1** — Passe de vérification DoD : build+lint+tsc+tests verts sur `master`, CI verte.
- [ ] **D2** — Déploiement **preview** + smoke test du parcours de bout en bout (SPEC).
- [ ] **D3** — Mettre à jour `docs/DEPLOYMENT.md` + `README` si besoin ; script migrations consolidé référencé.

> Après MVP (post-DoD, ne pas entamer sans nouveau GO) : flow first-run à l'inscription
> (redirect), freemium-entonnoir, photo→devis mis en avant landing, abstraction « métier-pack ».
