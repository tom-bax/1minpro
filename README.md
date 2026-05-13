# 1minpro

SaaS de génération de devis IA pour artisans du bâtiment.

## Stack

- **Framework** : Next.js 15 App Router + TypeScript strict
- **UI** : Tailwind CSS + shadcn/ui
- **Auth & BDD** : Supabase (magic link, Google OAuth, Postgres + RLS)
- **IA** : Anthropic SDK (claude-sonnet-4-6) via Server Actions
- **Emails** : Resend
- **Rate limiting** : Upstash Redis
- **Monitoring** : Sentry
- **Déploiement** : Vercel

## Lancer en local

```bash
# 1. Installer les dépendances
npm install

# 2. Copier et remplir les variables d'environnement
cp .env.local.example .env.local

# 3. Lancer le serveur de développement
npm run dev
```

L'app sera disponible sur [http://localhost:3000](http://localhost:3000).

## Configurer Supabase

1. Crée un projet sur [supabase.com](https://supabase.com)
2. Va dans **SQL Editor** et colle le contenu de [`supabase/schema.sql`](./supabase/schema.sql)
3. Active les providers d'auth : **Email (magic link)** et **Google OAuth**
4. Configure les **Redirect URLs** dans Auth > URL Configuration :
   - `http://localhost:3000/api/auth/callback` (développement)
   - `https://ton-domaine.com/api/auth/callback` (production)

## Variables d'environnement

Voir [`.env.local.example`](./.env.local.example) pour la liste complète.

| Variable | Où la trouver |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Settings > API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase > Settings > API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > Settings > API |
| `ANTHROPIC_API_KEY` | console.anthropic.com |
| `RESEND_API_KEY` | resend.com > API Keys |
| `UPSTASH_REDIS_REST_URL` | console.upstash.com |
| `UPSTASH_REDIS_REST_TOKEN` | console.upstash.com |
| `SENTRY_DSN` | sentry.io > Project Settings |

## Structure du projet

```
src/
  app/
    (public)/          → Landing, login, signup, devis public
    (app)/app/         → Dashboard artisan (protégé)
    api/auth/callback/ → Handler OAuth Supabase
  components/
    ui/                → shadcn/ui
    marketing/         → Hero, Features, Footer
    app/               → Sidebar
  lib/
    supabase/          → Clients server/client/middleware
    env.ts             → Validation env vars (zod)
  types/
    database.ts        → Types Supabase (à régénérer)
supabase/
  schema.sql           → Schéma Postgres complet
middleware.ts          → Protection routes /app/*
```

## Roadmap

- **Semaine 1** ✅ Fondation (auth, BDD, landing)
- **Semaine 2** — Moteur IA + génération devis
- **Semaine 3** — Export PDF (@react-pdf/renderer)
- **Semaine 4** — Stripe + déploiement prod
