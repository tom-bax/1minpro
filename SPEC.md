# SPEC — 1minpro (MVP)

> Source de vérité du **périmètre MVP**. Détail technique : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
> Stratégie/concurrence : [`docs/COMPETITION.md`](docs/COMPETITION.md). Roadmap longue : [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Ce qu'est l'app
SaaS de **devis IA pour artisans du bâtiment** (module **plaquiste** en premier).
Pas un « devis en 1 min » (commodité) mais un **cerveau de prix** : l'IA chiffre sur
**les prix réels de l'artisan**, pas des tarifs génériques. Pitch : *« Chiffre juste,
gagne le chantier, encaisse. »*

## Utilisateur cible
Plaquiste indépendant / TPE en France : peu de temps, souvent sur chantier, veut
répondre vite et juste pour gagner l'affaire sans perdre de marge. Zéro appétence
pour la saisie fastidieuse.

## Features du MVP (le strict nécessaire pour les premiers utilisateurs)
1. **Onboarding « TES prix »** — l'artisan renseigne son taux horaire et importe sa
   grille tarifaire (collage → parsing IA → catalogue). Un *first-run flow* le guide
   avant son premier devis. **C'est ce qui active le wedge** : dès que le catalogue
   est rempli, la génération bascule sur ses prix.
2. **Génération de devis IA calibrée** — depuis une description **ou une photo**
   (vision). `tool_use` forcé, totaux calculés serveur, TVA légale auto (5,5/10/20).
3. **Édition + PDF** — retouche en langage naturel (chatbot), export PDF conforme.
4. **Boucle commerciale** — envoi au client (email), page publique par token,
   **acceptation/refus signés en ligne**, relances automatiques.
5. **Pilotage & fiabilité** — tableau de bord (4 stats + indicateur de calibrage),
   **Sentry**, dégradation gracieuse de tous les services optionnels.

> Déjà livré et inclus au produit : **facturation légale** (acompte/solde/avoir,
> numérotation, immuabilité, PDF) — disponible dès la migration 005 appliquée.

## Stack
Next.js 15 (App Router, RSC) · TypeScript strict · Tailwind + shadcn v4 · Supabase
(auth + Postgres + RLS) · Anthropic `claude-sonnet-4-6` (`tool_use`) · Stripe · Resend ·
Upstash · `@react-pdf/renderer` · Vitest · Vercel (`master`). Détails : `docs/ARCHITECTURE.md`.

## Definition of Done (vérifiable)
Le MVP est « fait » quand **tout** ci-dessous est vrai :
- [ ] `master` verte : `npm run build`, `npm run lint`, `npx tsc --noEmit`, `npx vitest run` — 0 erreur ; CI `quality` verte.
- [ ] Les 4 PR en cours (#25–#28) sont mergées sur `master`, branches supprimées.
- [ ] **Parcours de bout en bout** vérifiable sur un déploiement preview :
  signup → onboarding (taux horaire + import prix) → génération devis (texte **et** photo)
  → édition chatbot → PDF → envoi → acceptation/refus signés côté client → stats au dashboard.
- [ ] **Wedge vérifié** : avec un catalogue rempli, un devis généré reprend les prix de
  l'artisan (chemin `buildSystemPromptPlaquiste`), pas les prix génériques.
- [ ] **First-run** : un artisan non configuré est guidé vers la config de ses prix
  avant de générer, et averti s'il génère sans (non bloquant).
- [ ] **Skip-gracieux** : l'app démarre et le parcours cœur fonctionne sans
  `RESEND/STRIPE/SENTRY/UPSTASH` (aucun crash dû à une variable absente).
- [ ] Migrations `004/005/006` documentées dans `docs/DEPLOYMENT.md` + script consolidé fourni.

## Prérequis manuels (hors-code — action de Tom, hors périmètre agent)
- Appliquer les migrations **004 + 005 + 006** (SQL Editor Supabase) — 005 débloque la facturation.
- Variables Vercel : `CRON_SECRET`, `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`.
> L'agent n'a pas d'accès DB prod (`.env.local` en placeholders) → il **ne peut pas**
> appliquer les migrations ; il fournit le script et documente l'étape.

## Hors périmètre MVP (différé — cf. roadmap)
Multi-métiers, mobile/offline natif, Factur-X, tiers freemium/Équipe, chantier/pointage,
pré-comptabilité, acompte en ligne (open banking).
