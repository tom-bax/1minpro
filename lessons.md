# lessons.md — 1minpro

Une leçon par entrée : correction reçue ou approche confirmée. **À relire en début de session.**
N'y consigner que ce que le code / l'historique git ne montre pas déjà.

## Repo & environnement
- **Le produit = ce repo** (`PapySalace/1minpro`, Next.js, branche `master`). L'autre dépôt
  `1minpro-mvp` (HTML statique + Airtable) est **archivé** — ne pas y toucher.
- **Migrations = manuelles par Tom** : pas de Supabase CLI, `.env.local` local en placeholders
  (pas d'accès DB prod). L'agent fournit le SQL et documente ; il n'exécute pas.
- **Migration 005 n'est PAS ré-exécutable** (`create table`/`create trigger` sans garde) —
  premier passage uniquement. 004 et 006 sont idempotentes.
- **Ne jamais `npm run build` pendant que `npm run dev` tourne** (même `.next` → corruption → 500).
  Pendant le dev : `npx tsc --noEmit` + `npm run lint`. Le **build est vérifié par la CI** sur la PR.

## Conventions de travail
- **feat branch → PR → CI `quality` verte → squash merge** ; jamais de push direct `master`.
- Attribution git désactivée globalement (pas de `Co-Authored-By`).
- Modèle + budgets IA centralisés dans `src/lib/ai/config.ts` (source unique).

## Produit / architecture
- **Le wedge s'active dès que le catalogue est non vide** : `generate.ts` bascule sur
  `buildSystemPromptPlaquiste` (prix réels). Le taux horaire n'est **plus requis** (corrigé
  2026-07-11) — les prestations importées portent déjà leur prix ; le taux ne sert qu'à
  calculer le prix des prestations à *temps* seul. Catalogue vide → prompt générique.
- 🐛 **Bug corrigé (2026-07-11)** : le gate exigeait `taux_horaire && catalogue>0` → un artisan
  qui importait ses prix **sans** renseigner son taux obtenait des **prix génériques** (symptôme
  Tom : « les prix ne sont pas repris »). Fix : gate sur `catalogue.length>0` seul + `tauxHoraire ?? 0`
  + guard `formatCataloguePourPrompt` (pas de 0€) + `prompts.test.ts` de régression.
- **Import robuste (2026-07-11, recherche formats BTP FR)** : (1) prix — capture `prix_texte`
  brut + `parsePriceFr()` serveur qui n'extrait que le **premier nombre** (« 24€/m2 » → 24,
  « 35 à 45 € » → 35 ; ne PAS strip-and-concat, ça corrompait le prix) ; (2) **unité** —
  `normalizeUnite()` (m2/M²/pièce/ML… → barème, défaut « u ») ; (3) **parsing résilient par
  ligne** via `resolveImportedPrestations()` (pure, testée sur grille sale) — une entrée
  invalide ne casse plus tout l'import. Diag : log Vercel `[parsePrestations] parsed=N avecPrix=M dropped=K`.
  Leçon méta : **tester la logique pure sur des inputs réalistes « sales » attrape les bugs**
  que les tests « propres » ratent.
- **Test d'intégration `wedge-chain.test.ts` (2026-07-11)** : coud onboarding→import→catalogue→
  filtre→prompt calibré→totaux (seules les 2 frontières IA simulées). En le concevant, trouvé
  une incohérence : `onboarding.isReadyToQuote` exigeait le taux horaire alors que `generate.ts`
  (depuis #38) chiffre sur le catalogue seul → le bandeau « prix non configurés » mentait.
  Corrigé : `isReadyToQuote = catalogueDone`. **Les tests d'intégration attrapent les contrats
  cassés entre unités, que les tests unitaires (verts chacun) ratent.**
- Invariant : **l'IA ne calcule jamais les totaux** (`computeTotals` serveur, après validation Zod).
- Services optionnels (Resend/Stripe/Upstash/Sentry) : **skip-gracieux obligatoire**, jamais de crash sur variable absente (`src/lib/env.ts`).

## Tranché
- ✅ **Tokens de marque OK en prod** (A1, 2026-07-10) : la note vault *« `bg-primary` KO en prod »*
  est **périmée** (pré brand kit #19/#20). `globals.css` définit les tokens en Tailwind v4
  (`@theme inline` → `--color-primary: var(--primary)`), et `master` shippe déjà `bg-primary`/
  `text-primary` partout (abonnement, dialogs, pages devis/factures) — live + CI verte. On peut
  utiliser les classes tokens sans crainte.
- 🐛 Bug pré-existant repéré (hors scope MVP) : `abonnement/page.tsx:102` → `bg-primary/10/40`
  (double opacité, classe invalide). À nettoyer un jour.

## Risques à vérifier (non tranchés)
- **Middleware racine (`middleware.ts`)** : Edge Runtime — ne jamais importer `@/lib/...` dedans
  (logique inline). Gotcha connu côté vault.

## Limites de l'agent
- **Pas de smoke-test end-to-end** : `.env.local` local = placeholders (Supabase/Anthropic) →
  l'agent vérifie build (CI) + tsc + lint + tests unitaires, mais **ne peut pas** exercer le
  parcours réel (auth, génération, DB). Le smoke-test live reste une action manuelle de Tom
  (ou via preview Vercel avec vrais env).

## Coût IA
- `formatCataloguePourPrompt()` injecte **tout** le catalogue actif à chaque génération
  (~1000-1500 tokens si 30 prestations). Filtre contextuel prévu (BACKLOG C1).
