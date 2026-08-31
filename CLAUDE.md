@AGENTS.md

# 1minpro — Instructions Claude Code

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
  migrations/         ← migrations SQL numérotées
  schema.sql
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

Les quatre vérifications, avant d'ouvrir la PR :

1. `npx vitest run` — tous les tests au vert
2. `npx tsc --noEmit` — aucune erreur de type
3. `npx next lint` — 0 erreur
4. `npm run verify:ui` — mesures dans un vrai navigateur (mise en page 375/390 px,
   accessibilité axe-core, parcours `/demo` de bout en bout)

**Après le merge, une cinquième :**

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

## 🧠 Mémoire

Après chaque correction importante : mettre à jour la section **Gotchas** ci-dessus.  
Décisions importantes → `obsidian:edit_note("Projets/1minpro.md")`
