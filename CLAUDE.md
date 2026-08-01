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
vercel --prod        # deploy production
```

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
  elles renvoient `{ error: "Non authentifié" }` / un 401 au client.
- `src/lib/supabase/require-user.test.ts` interdit structurellement le retour du défaut.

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

1. `npm run build` — doit passer sans erreur
2. `npm run lint` — zéro warning bloquant
3. `git add <fichiers> && git commit` — commits séparés par fichier
4. `git push origin master`
5. `vercel --prod` si besoin de forcer (sinon Vercel auto-deploy depuis GitHub)

## 🧠 Mémoire

Après chaque correction importante : mettre à jour la section **Gotchas** ci-dessus.  
Décisions importantes → `obsidian:edit_note("Projets/1minpro.md")`
