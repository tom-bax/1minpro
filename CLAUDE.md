@AGENTS.md

# 1minpro — Instructions Claude Code

> ## 🤝 Commencer ici : `/debut`
>
> Trois fichiers, trois rôles — ne pas les confondre :
>
> | fichier | rôle | règle |
> |---|---|---|
> | [`docs/ETAT.md`](docs/ETAT.md) | **l'état** mesuré du produit | **remplacé** à chaque session |
> | [`docs/PASSATION.md`](docs/PASSATION.md) | **le savoir tacite** — ce qui a mordu, ce qui ment | **append-only**, entrée en tête |
> | ce fichier + `lessons.md` | **la loi** et les leçons durables | rarement touchés |
>
> **`/debut`** lit les deux premiers et vérifie que ce qu'ils affirment est encore
> vrai. **`/fin`** lance les portes et **refuse de clore** sans entrée de
> passation datée du jour.
>
> Ne JAMAIS éditer une entrée passée de la passation : si elle était fausse,
> l'entrée du jour le dit.

## 📋 Projet

SaaS de génération de devis IA pour artisans. Live : https://1minpro.com  
Repo : `PapySalace/1minpro` · Branche : **`master` uniquement** · Deploy : Vercel

## 🛠️ Stack

| Couche | Tech |
|--------|------|
| Framework | Next.js 15 App Router (RSC par défaut) |
| Auth + DB | Supabase (`@supabase/ssr` + `@supabase/supabase-js`) |
| UI | shadcn v4 · style `base-nova` · cssVariables · lucide-react |
| IA | `@anthropic-ai/sdk` |
| Email | Resend |
| Rate limit | Upstash Redis (`@upstash/ratelimit`) |
| PDF | `@react-pdf/renderer` |
| Tests | Vitest + coverage |
| Erreurs | Sentry |
| Validation | Zod + react-hook-form |

## 📁 Structure clé

> Carte complète, invariants et roadmap : **`docs/ARCHITECTURE.md`** (à lire avant tout gros chantier).

```
src/
  app/
    (app)/app/        ← routes authentifiées (devis, prestations, profil, abonnement)
    (public)/         ← pages publiques (landing, auth, /devis/[token])
    api/              ← route handlers (chat, pdf, stripe, cron, public)
  components/
    ui/ · app/ · chat/ · marketing/ · pdf/
  lib/                ← logique métier PAR DOMAINE
    ai/               ← config.ts (modèle+tokens, source unique) · prompts · chat/
    devis/            ← totals.ts (calcul serveur) · statuts.ts (cycle de vie) · share · relance
    billing/          ← stripe.ts · subscription.ts (gating)
    tva/              ← règles légales françaises
    supabase/         ← server (SSR) · client (browser) · admin (service_role)
    env.ts · email.ts · ratelimit.ts · url.ts · utils.ts
  types/              ← types + schémas Zod UNIQUEMENT (jamais de logique)
supabase/
  migrations/         ← TOUT le schéma, numéroté 000 → 008 (rien hors de ce dossier)
```

## ⚡ Commandes

```powershell
$env:PATH = "C:\Program Files\nodejs;$env:APPDATA\npm;" + $env:PATH
npm run dev          # dev local
npm run build        # vérifier avant deploy
npm run lint         # ESLint
npm run test         # Vitest
npm run verify:ui    # mesures dans un vrai navigateur (6 contrôles)
npm run verify:deploy # après un merge : la prod sert-elle bien master ?
npm run verify:prod  # la prod est-elle UTILISABLE ? (base joignable, pas de fuite)
```

> Le déploiement se fait **par merge sur `master`**, pas à la main. `vercel --prod`
> depuis un poste envoie le répertoire local et n'a ni les métadonnées Git ni la
> garantie d'être à jour — à réserver à un rattrapage, quand le hook a sauté.

## 🚨 Gotchas critiques

### shadcn v4
- Style `base-nova` avec `cssVariables: true` — utilise `bg-background`, `text-foreground`, etc.
- **Jamais `bg-primary` en dur** → les variables CSS ne s'appliquent pas en prod → utilise `bg-blue-600` ou la variable CSS directe
- **Pas d'`asChild`** sur les composants shadcn v4 — API différente de v3
- Ajouter des composants : `npx shadcn add <component>` (jamais copier-coller depuis v3)

### Supabase SSR
- **Server Components / Route Handlers** → `createServerClient` depuis `@/lib/supabase/server`
- **Client Components** → `createBrowserClient` depuis `@/lib/supabase/client`
- Ne jamais utiliser le browser client côté serveur — les cookies ne sont pas transmis
- Les migrations vont dans `supabase/migrations/` avec `supabase db push`

### Next.js 15 App Router
- RSC par défaut — ajouter `'use client'` uniquement si hooks/events nécessaires
- Les Server Actions sont dans `src/app/` avec `'use server'`
- Lire `node_modules/next/dist/docs/` en cas de doute sur une API

### Anthropic SDK
- Toujours activer le **prompt caching** sur les messages système longs
- Streamer les réponses longues via `stream()` pour l'UX

### Authentification des pages `(app)`
- **Chaque page appelle `requireUser()`** (`lib/supabase/require-user.ts`) — jamais
  `createClient()` + `getUser()` à la main, jamais `user!`.
- **Un layout ne protège pas ses pages** : React les rend EN PARALLÈLE, le `redirect()`
  du layout n'empêche donc pas la page de s'exécuter. Sur une session expirée, `user!.id`
  levait une `TypeError` et l'artisan voyait une page d'erreur au lieu de l'écran de
  connexion (constaté en production : 6 fois, 3 artisans, juillet 2026). Le layout du
  groupe reste une garde générale, pas une garantie.
- Les **Server Actions** et **routes API** ont un autre contrat : elles ne redirigent pas,
  elles renvoient une erreur au client (`SESSION_EXPIREE`, ou un 401).
- `src/lib/supabase/require-user.test.ts` interdit structurellement le retour du défaut.

### Une erreur n'est pas un zéro — LA règle du dépôt

C'est le défaut le plus coûteux rencontré ici, et il revient sous dix formes. Avec
Supabase, `data` et `count` valent `null` **quand la lecture échoue ET quand il n'y a
rien**. Confondre les deux produit un écran, un devis ou une facture *plausibles et faux* —
jamais une erreur visible.

- **Lecture** : toujours déstructurer `error`. Ne jamais écrire `data ?? []`, `count ?? 0`
  ou `profile?.x ?? défaut` sans avoir écarté l'échec d'abord.
- **`.single()` rend une erreur quand il n'y a AUCUNE ligne** → « supprimé » et
  « injoignable » deviennent indiscernables. Utiliser **`maybeSingle()`**.
- **Écriture** : mettre à jour zéro ligne **n'est pas une erreur** en Postgres. Ajouter
  `.select("id")` et vérifier les lignes touchées, sinon on affiche « enregistré » sans
  avoir rien écrit.
- **Plafond 1000 lignes silencieux** de PostgREST → `fetchAllRows` (`lib/supabase/paginate`).
- **Sans `ORDER BY`**, PostgREST trie par `ctid` : deux tranches peuvent se recouvrir, et
  une fenêtre `.limit()` peut exclure toujours les mêmes lignes.

Modules à réutiliser plutôt que réécrire : `listState` / `reportLoadError`
(`lib/list-state`), `decideCatalogue` (`lib/ai/catalogue-readiness`), `decideProfil` +
`PROFIL_INDISPONIBLE` (`lib/profil/lecture`), `readCounters` (`lib/onboarding`), `nextDevisSequence` (`lib/devis/numerotation`),
`suiteWebhook` (`lib/billing/webhook-plan`), `LoadErrorState` (composant).

### Garde-fous structurels (tests qui lisent le code source)

Certains défauts compilent parfaitement : aucun test unitaire ne peut les attraper. Ceux-ci
lisent les fichiers du dépôt et échouent si le motif revient. **Ne pas les contourner** —
ils ont chacun trouvé des cas qu'une relecture avait manqués.

| Test | Ce qu'il interdit |
|------|-------------------|
| `lib/supabase/require-user.test.ts` | `user!` et `getUser()` à la main dans une page `(app)` |
| `lib/messages-artisan.test.ts` | Jargon, nom de fournisseur ou de variable d'env dans un message affiché |
| `lib/devis/pdf-routes.test.ts` | JSON d'erreur, absence de page brandée, `.single()` dans une route PDF |
| `lib/ai/config.test.ts` | Un délai IA (reprises comprises) plus long que le `maxDuration` du segment |
| `lib/supabase/rls-audit.test.ts` | Une policy RLS dont le prédicat ne rattache la ligne à aucun appelant |
| `lib/listes-plafond.test.ts` | Un total affiché dérivé de `.length` d'une lecture plafonnée, ou une lecture de liste sans fenêtre explicite |
| `lib/billing/checkout-garde.test.ts` | Un paiement ouvert sans avoir confronté le tarif réel au prix affiché |
| `lib/supabase/migrations-completes.test.ts` | Un fichier SQL de schéma hors `migrations/`, une migration non rejouable, un trou de numérotation |

### RLS — un prédicat qui ne nomme pas l'appelant ne protège personne

Une policy Postgres filtre des **lignes** ; elle n'exige rien de celui qui
demande. `using (share_token is not null)` est donc vrai pour tout le monde,
identiquement — et la clé `anon` est **publique** (elle part dans le bundle
navigateur). Ce défaut a exposé les devis partagés de tous les artisans, entre
eux et à l'extérieur, jusqu'à la migration 008. Détail complet et vérification
sur la base de production : **`docs/SECURITE-RLS.md`**.

> Toute nouvelle policy doit mentionner `auth.uid()` (ou `auth.jwt()`) dans son
> `using` ou son `with check`. `npm run verify:rls` le refuse sinon. Une
> ouverture délibérée s'écrit `-- rls-audit: ouverture assumee — <raison>` juste
> au-dessus du `create policy`.

### Un total affiché ne se dérive jamais d'une fenêtre

`data.length` est plafonné à 1000 lignes **sans le signaler**. Un compteur qui
en dérive est faux, plausible et silencieux — même famille que « une erreur
n'est jamais un zéro ». Le total vient d'un `count: "exact"` (que le plafond
n'affecte pas) ; la fenêtre de lignes est **demandée** (`.range` / `.limit`) et
**annoncée** quand elle tronque. Réutiliser `resumerListe()` (`lib/liste-totaux`).

### Une migration se rejoue, ou elle n'est pas sûre

Les migrations de ce dépôt sont appliquées **à la main**, en collant le SQL dans
le SQL Editor de Supabase. Il n'y a pas de table de suivi : une migration qui
échoue à mi-parcours parce qu'une policy existe déjà laisse un état partiel, et
rien ne dit où l'on en était. Les 001 et 005 étaient dans ce cas.

> Toute nouvelle migration doit être **rejouable** : `if not exists` sur les
> tables et index, `drop ... if exists` avant chaque `create policy` et
> `create trigger`. `node scripts/db-local.mjs --rejouer` le vérifie en
> comparant l'empreinte des policies avant et après un second passage.

### Partage public de devis (sans auth)
- Les pages/routes publiques `(/devis/[token]`, `/api/public/...`) utilisent le **client service_role**
  (`lib/supabase/admin.ts`) — jamais côté navigateur. Sécurité = validation stricte du `share_token`
  + expiration + statut, **pas** une RLS anonyme en écriture.
- `lib/url.ts::getSiteOrigin()` pour construire les liens absolus (env `NEXT_PUBLIC_SITE_URL` → headers → fallback).
- `lib/email.ts` suit le pattern « skip gracieux » : sans `RESEND_API_KEY`, l'envoi est simulé (pas de crash).

### Lint appliqué au build
- `npm run lint` doit rester à **0 erreur** : le lint est ré-activé dans `next.config.ts`
  (plus de `ignoreDuringBuilds`). Un identifiant volontairement inutilisé se préfixe par `_`.
- Tests : `npm run test` (Vitest). La logique pure (totaux, TVA, diff, partage, email) est couverte.

## ✅ Workflow deploy

**Jamais de push direct sur `master`.** Branche `feat/*` ou `fix/*` → PR → squash merge.
Vercel déploie `master` en production automatiquement à chaque merge.

Les cinq vérifications, avant d'ouvrir la PR :

1. `npx vitest run` — tous les tests au vert
2. `npx tsc --noEmit` — aucune erreur de type
3. `npm run lint` — 0 erreur (ESLint directement : `next lint` est déprécié et retiré dans Next 16)
4. `npm run verify:ui` — mesures dans un vrai navigateur (mise en page 375/390 px,
   accessibilité axe-core, parcours `/demo` de bout en bout)
5. `npm run verify:rls` — aucune policy n'ouvre de lignes sans rattachement à l'appelant

Raccourci : **`npm run verify:tout`** enchaîne statique, suite, RLS et interface.

Les **écrans authentifiés** (`/app/**`) se mesurent avec une vraie session, sur
un socle Supabase local (Docker) — voir **`docs/SOCLE-LOCAL.md`** :

```bash
npx supabase start
node scripts/db-local.mjs --reinitialiser   # schema + 8 migrations + jeu d'essai
npm run verify:ui:app                        # /app/** dans un vrai Chrome
```

Sans ce socle, `npm run verify:ui` mesure les pages publiques et **écrit** que
les écrans authentifiés ne sont pas couverts — il ne les saute jamais en silence.
Préférer `npm run verify:suite` à `npx vitest run` : il échoue aussi quand la
suite **saute des fichiers**, panne qui rend un vert sans rien garantir.

**Après le merge, une sixième :**

```bash
npm run verify:deploy
```

Elle attend que la production serve **exactement** le commit de `master`, et
échoue sinon. Ce contrôle existe parce qu'un merge peut ne déclencher **aucun
déploiement** sans produire la moindre erreur : PR fermée, branche supprimée,
`master` à jour — et le correctif nulle part. C'est arrivé le 2 août 2026, et
seule une absence le signalait. Un déploiement d'un ANCÊTRE de `master` n'est
pas un demi-succès : c'est ce bug.

⚠️ **Ne jamais lancer un build pendant que `npm run dev` tourne** : ils partagent `.next`, le
serveur se met à servir des pages **sans CSS**, et toute mesure prise dans cet état invente
des défauts. `verify:ui` s'en protège via `NEXT_DIST_DIR=.next-verify` et son propre serveur.

## 📜 Contraintes et portes — la loi du projet

| Quoi | Où |
|---|---|
| Le produit | `PapySalace/1minpro`, Next.js 15, branche **`master`**, déployé sur Vercel |
| Autre dépôt | `1minpro-mvp` (HTML statique) — **archivé**, ne pas y toucher |
| Instructions | `CLAUDE.md` + `AGENTS.md` |
| Leçons durables | `lessons.md` |
| Architecture | `docs/ARCHITECTURE.md` |
| Socle local | `docs/SOCLE-LOCAL.md` |
| Fin de session mécanique | `docs/SESSION-WORKFLOW.md` (`npm run preflight`, `npm run wrap`) |

### Contraintes posées par Tom, toujours en vigueur

- **Secrets** — ne JAMAIS saisir, lire ou manipuler une clé API (Stripe `sk_`/`whsec_`,
  Resend, Supabase `service_role`). Les poser dans Vercel est la tâche de Tom.
- **Direction visuelle = source de vérité, NE PAS la recréer.** Interdits : dégradés
  décoratifs de startup IA, cartes SaaS interchangeables, quadrillage omniprésent,
  bordures épaisses partout, illustrations abstraites, formulations marketing vagues.
- **Workflow git** — branche `feat/*` ou `fix/*` → PR → **squash merge**. Jamais de
  push direct sur `master`. Jamais de reset brutal.
- **Architecture** — PAS de `middleware.ts` (supprimé volontairement : casse l'Edge Runtime).
- **Skip-gracieux** — l'absence d'un service optionnel ne doit jamais casser une page.
  **Exception : jamais sur un endpoint sortant.**
- **Zéro jargon technique visible par l'artisan.**
- **Autonomie** — « merge à chaque PR en auto et continue en autonomie ».
- **Standard de complétion** — « The marginal cost of completeness is near zero with AI.
  Do the whole thing. Do it right. […] Never present a workaround when the real fix
  exists. The standard isn't "good enough" — it's "holy shit, that's done." »

### Portes de vérification

```bash
npm run verify:statique   # types + lint
npm run verify:suite      # Vitest, avec compte de fichiers et d'assertions
npm run verify:rls        # 11/11 tables protégées
npm run verify:ui:app     # navigateur réel, pages publiques ET écrans authentifiés
npm run verify:deploy     # la prod sert-elle bien le SHA de master ?
npm run verify:prod       # santé réelle de https://1minpro.com
npm run db:local          # réinitialise le socle Supabase local + jeu d'essai
```

> ⚠️ **Relever les codes de sortie SANS pipe.** `npm run verify:statique | tail -3`
> renvoie le statut de `tail`, donc `0` : un `&&` derrière ne garde plus rien.
> Faire `npm run verify:statique > /tmp/x.txt 2>&1; echo $?`.

## 🧠 Mémoire

Après chaque correction importante : mettre à jour la section **Gotchas** ci-dessus.  
Décisions importantes → `obsidian:edit_note("Projets/1minpro.md")`

## 🧭 Discipline de complétion — unlazy

Pour tout chantier substantiel : **écrire les gates avant de coder**, dans
`.unlazy/<scope>/` (ignoré par git), puis n'annoncer terminé que ce qui est
atteint **avec sa preuve**. Un gate n'est atteint que si son processus sort en 0
ET que sa sortie contient l'attendu ; une case cochée sans preuve reste non
atteinte.

Les quatre règles qui ont réellement servi ici — marqueur de succès explicite,
contrôle négatif avant de croire une absence, audit qui prouve avoir inspecté
quelque chose, chiffres mesurés et non recopiés — sont dans **`docs/UNLAZY.md`**,
avec les pannes concrètes qui les ont motivées.
