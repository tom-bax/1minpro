# BACKLOG — 1minpro MVP

Items petits (≤ ~1 h), ordonnés pour livrer de la valeur **vérifiable à chaque merge**.
Cocher au fur et à mesure. Règle : jamais de merge rouge. Réf. périmètre : [`SPEC.md`](SPEC.md).

Légende : `[ ]` à faire · `[~]` en cours · `[x]` fait · `⛔` bloqué (voir `lessons.md`).

## Lot A — Consolider l'existant (4 PR ouvertes, CI verte)
- [x] **A1** — Tokens de marque : **OK en prod** (note vault périmée). `globals.css` @theme + déjà shippé sur `master` + CI verte. Voir `lessons.md`.
- [ ] **A2** — Merger **#25** (observations de prix) sur `master`, supprimer la branche.
- [ ] **A3** — Merger **#26** (Sentry) ; résoudre le conflit `docs/DEPLOYMENT.md` avec #25 si présent.
- [ ] **A4** — Merger **#27** (4 stats dashboard).
- [ ] **A5** — Merger **#28** (import « TES prix »).

## Lot B — First-run flow (feature MVP #1, cœur du wedge)
- [ ] **B1** — `src/lib/onboarding.ts` (pur, testé) : `computeOnboardingStatus({tauxHoraire, nbPrestations, nbDevis})` → étapes, `isReadyToQuote`, `nextStep`.
- [ ] **B2** — Page `/app/demarrer` : checklist onboarding (taux horaire → import prix → 1er devis) avec CTA vers `/app/profil` et `/app/prestations`.
- [ ] **B3** — Garde-fou (non bloquant) sur `/app/devis/nouveau` : bandeau « tes prix ne sont pas configurés → l'IA utilisera des tarifs génériques » quand `!isReadyToQuote`, lien vers `/app/demarrer`.
- [ ] **B4** — Entrée sidebar « Démarrer » tant que l'onboarding n'est pas complet.
- [ ] **B5** — Nudge dashboard quand catalogue vide (après #27 mergé) → `/app/demarrer`.

## Lot C — Qualité du wedge & coût
- [ ] **C1** — Catalogue contextuel : filtrer les prestations par mots-clés du chantier
  avant `buildSystemPromptPlaquiste()` (pur + tests, fallback « tout si < 2 »). Gain -40/-60 % tokens système. *(source : conseil vault 2026-07-10)*

## Lot D — Verrouillage MVP
- [ ] **D1** — Passe de vérification DoD : build+lint+tsc+tests verts sur `master`, CI verte.
- [ ] **D2** — Déploiement **preview** + smoke test du parcours de bout en bout (SPEC).
- [ ] **D3** — Mettre à jour `docs/DEPLOYMENT.md` + `README` si besoin ; script migrations consolidé référencé.

> Après MVP (post-DoD, ne pas entamer sans nouveau GO) : flow first-run à l'inscription
> (redirect), freemium-entonnoir, photo→devis mis en avant landing, abstraction « métier-pack ».
