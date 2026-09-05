# 1minpro

SaaS de génération de devis IA pour artisans du bâtiment.

## Documentation
- [`SPEC.md`](SPEC.md) — périmètre MVP, utilisateur cible, **Definition of Done**.
- [`BACKLOG.md`](BACKLOG.md) — items priorisés, cochés au fil des merges.
- [`lessons.md`](lessons.md) — leçons de session (à relire avant de coder).
- [`docs/`](docs/) — architecture, roadmap, concurrence, **déploiement & étapes manuelles**.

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

## 📚 Documentation

Toute la doc de référence est dans **[`docs/`](./docs/README.md)** :
[Architecture & invariants](./docs/ARCHITECTURE.md) ·
[Roadmap](./docs/ROADMAP.md) ·
[Déploiement & étapes manuelles](./docs/DEPLOYMENT.md) ·
[Workflow de session](./docs/SESSION-WORKFLOW.md).

> Instructions pour agents IA : `CLAUDE.md` (+ `AGENTS.md`).

## Configurer Supabase

1. Crée un projet sur [supabase.com](https://supabase.com)
2. Applique le schéma : `npx supabase link --project-ref <ref>` puis `npx supabase db push`
   (les migrations `000` → `008` partent dans l'ordre — plus rien à coller à la main)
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

## Structure & roadmap

Le code est organisé **par domaines métier** dans `src/lib/{ai,devis,billing,tva}`.
Carte complète, invariants et roadmap dans [`docs/`](./docs/README.md).
