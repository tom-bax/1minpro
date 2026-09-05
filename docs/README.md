# 📚 Documentation — 1minpro

Point d'entrée unique de la documentation du projet. La racine ne garde que
`README.md` (démarrage), `CLAUDE.md` + `AGENTS.md` (instructions agents).

| Document | Contenu |
|---|---|
| [PASSATION.md](PASSATION.md) | **🤝 À LIRE EN PREMIER** — journal de passation entre sessions : état réel, blocages, par quoi reprendre. Une entrée à y ajouter en fin de session |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Carte du code par domaines, **7 invariants à ne jamais casser**, structure `lib/` |
| [ROADMAP.md](ROADMAP.md) | Ce qui est livré, en cours, et à venir (priorisé) |
| [COMPETITION.md](COMPETITION.md) | **Analyse concurrentielle** (Obat, Tolteck, Costructor…), positionnement, wedge |
| [PRET-A-VENDRE.md](PRET-A-VENDRE.md) | **⭐ Ce qui reste avant d'encaisser** : Stripe, Resend, mentions légales, décision HT/TTC |
| [DEPLOYMENT.md](DEPLOYMENT.md) | **Étapes manuelles** hors-code : migrations DB, variables Vercel, cron, DNS |
| [GO-LIVE.md](GO-LIVE.md) | **Checklist de mise en prod (~15 min)** : SQL consolidé, env, deploy, smoke-test end-to-end, rollback |
| [SESSION-WORKFLOW.md](SESSION-WORKFLOW.md) | Workflow de fin de session token-cheap (`npm run preflight` / `wrap`) |
| [ADR-001](ADR-001-source-of-truth-airtable-supabase.md) | Décision d'architecture : source de vérité Airtable → Supabase (récupéré de l'ancien MVP) |

## Repères rapides
- **Live** : https://1minpro.com · **Repo** : `PapySalace/1minpro` · branche `master` · déploiement Vercel
- **Stack** : Next.js 15 (App Router, RSC) · Supabase (auth + Postgres + RLS) · Anthropic · Stripe · Resend · Upstash
- **Deux dépôts** : `PapySalace/1minpro` = **le produit** (cette app Next.js). `1minpro-mvp` = ancien MVP HTML statique, **archivé**, non déployé.
