# 🗺️ ROADMAP — 1minpro

SaaS de génération de devis IA pour artisans (module plaquiste prioritaire).
Live : **https://1minpro.com** · Repo : `PapySalace/1minpro` · Deploy : Vercel.

> Dernière mise à jour : 2026-06-01 — **Boucle d'envoi/acceptation livrée (Phase 1).**

---

## ✅ Fait

### Foundation
- Next.js 15 App Router (RSC), TypeScript strict, Tailwind, shadcn v4
- Auth Supabase : email/mot de passe + lien magique + Google OAuth
- Schéma DB complet + RLS : `profiles`, `clients`, `devis`, `agent_runs`
- Module plaquiste : `prestations_catalogue`, `materiaux`, `devis_versions` (migration 001)
- Migration **002** : partage / acceptation (`share_token` unique, index, RLS publique)

### Moteur métier
- `generateDevis()` — Anthropic `tool_use` forcé, rate-limit Upstash (20/24h), prompt calibré sur le catalogue réel
- Totaux **toujours calculés côté serveur** (`computeTotals`) — l'IA ne calcule jamais les montants
- Règles TVA légales France (`lib/tva/rules.ts`) : 5,5 / 10 / 20 %
- Chatbot IA de modification de devis avec diff-engine + versioning
- Génération PDF juridiquement conforme (`@react-pdf/renderer`)

### 🆕 Boucle commerciale complète (Phase 1)
- **Envoi au client** : `shareDevis()` génère un `share_token`, passe le devis en « envoyé », envoie l'email (Resend)
- **Page publique** `/devis/[token]` : consultation responsive du devis + téléchargement PDF public
- **Acceptation / refus en ligne** : signature « Bon pour accord » (art. 1367 Code civil), notification email à l'artisan
- **Timeline de statut** sur la page artisan (envoyé / accepté / refusé + signataire)
- Le devis se **fige** une fois accepté/refusé (chatbot désactivé) pour préserver l'intégrité

### Qualité
- **54 tests Vitest** (computeTotals, share, TVA, diff-engine, email) — tous verts
- **Lint 0 erreur / 0 warning**, appliqué au build (`next.config.ts`)
- Build de production vert

---

## 🔴 Action manuelle requise (hors code)

### ⏳ Migrations DB à appliquer (relances + facturation)
Pas de Supabase CLI local → **SQL Editor du dashboard Supabase** (New query → coller → Run) :
1. `supabase/migrations/004_relances.sql` — colonnes `relances_count`, `derniere_relance_le` + index
2. `supabase/migrations/005_facturation.sql` — table `factures`, `facture_compteurs`,
   fonction `next_facture_numero()`, trigger d'immuabilité, RLS

Les deux sont idempotents (`if not exists` / `create or replace`). **Tant que 005 n'est pas
appliquée, la facturation (actions PR 2/2) ne fonctionnera pas** (table absente).

### ⏳ Activer les relances automatiques (Vercel)
- Ajouter la variable `CRON_SECRET` (chaîne aléatoire longue) dans Vercel → Settings → Environment Variables
- Vérifier **Settings → Cron Jobs** (le plan doit autoriser au moins 1 cron/jour) — le cron
  `/api/cron/relances` (09:00 UTC) est déjà déclaré dans `vercel.json`
- Redeploy

### DNS — `1minpro.com/signup` peut renvoyer 404
Le domaine peut encore pointer vers un site **Hostinger Horizons** qui intercepte le trafic
avant Vercel. **À faire dans le panneau Hostinger** :
- soit désactiver le site Horizons,
- soit basculer les nameservers sur `ns1.vercel-dns.com` / `ns2.vercel-dns.com`.

Le build Vercel et la route `/signup` sont corrects côté code.

### Variables d'environnement Vercel (prod)
Vérifier que sont bien définies : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM`,
`NEXT_PUBLIC_SITE_URL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`.
Le domaine d'envoi `RESEND_FROM` doit être **vérifié dans Resend** (SPF/DKIM).

---

## ✅ Phase 2 — Monétisation (Stripe) — LIVRÉE

- **Checkout** : `createCheckoutSession()` (mode subscription, codes promo activés)
- **Portail de facturation** : `createPortalSession()` (gérer / résilier)
- **Webhook** `/api/stripe/webhook` : signature vérifiée, gère `checkout.session.completed`,
  `customer.subscription.created|updated|deleted`, `invoice.payment_failed`
- **Gating** : essai gratuit limité à `TRIAL_DEVIS_LIMIT` (5) devis, puis upgrade requis
  (appliqué dans `generateDevis`)
- **Page** `/app/abonnement` : plan courant, quota restant, upgrade / gestion
- Migration **003** (appliquée en prod) : `stripe_subscription_id`, `subscription_period_end`
- Logique pure 100% testée (`lib/subscription.ts` — 19 tests)

**À configurer côté Stripe (manuel)** : créer un produit + prix récurrent → `STRIPE_PRICE_ID`,
un webhook vers `/api/stripe/webhook` → `STRIPE_WEBHOOK_SECRET`, et `STRIPE_SECRET_KEY`.
Sans ces variables, l'app fonctionne (bouton désactivé, skip gracieux).

## 🔜 Prochaines phases

### Phase 3 — Robustesse & croissance
- Réintégrer **Sentry** proprement (retiré en Next 16/Turbopack ; OK en Next 15/webpack)
- CI GitHub Actions : `test` + `build` + `lint` sur chaque PR
- Relances automatiques (devis envoyé sans réponse après X jours)
- Multi-métiers : électricien, peintre, maçon (le moteur est déjà générique)
- Espace client : historique des devis, multi-devis par client

---

## 🧱 Architecture de la boucle de partage

```
Artisan (/app/devis/[id])
   │  SendDevisDialog → shareDevis()  [server action, RLS]
   │     ├─ génère/réutilise share_token + expiration
   │     ├─ statut = "envoye", envoye_le
   │     └─ sendDevisShareEmail()  ── Resend ──▶ 📧 Client
   ▼
Client (/devis/[token])              [page publique, client admin service_role]
   │  consulte le devis + PDF (/api/public/devis/[token]/pdf)
   │  DevisPublicActions → respondToDevis()  [server action]
   │     ├─ valide token + expiration + statut "envoye"
   │     ├─ accepte: signature_client, accepte_le, statut="accepte"
   │     │  refuse:  refuse_le, statut="refuse"
   │     └─ sendDevisDecisionEmail()  ── Resend ──▶ 📧 Artisan
   ▼
Artisan voit la décision (timeline de statut, devis figé)
```

**Sécurité** : la page/route publiques utilisent le client `service_role` (`lib/supabase/admin.ts`)
mais l'accès est strictement borné par la correspondance du `share_token`, sa non-expiration
et le statut courant — jamais par une RLS anonyme en écriture.

---

## 📁 Fichiers clés de la Phase 1

| Fichier | Rôle |
|---------|------|
| `lib/supabase/admin.ts` | Client service_role (opérations publiques par token) |
| `lib/share.ts` | Génération token, expiration, URL — **logique pure testée** |
| `lib/email.ts` | Templates + envoi Resend (skip gracieux sans clé) |
| `lib/url.ts` | Résolution de l'origine du site (env → headers → fallback) |
| `app/(app)/app/devis/[id]/_actions/share.ts` | Action d'envoi |
| `app/(app)/app/devis/[id]/_components/send-devis-dialog.tsx` | UI d'envoi |
| `app/(public)/devis/[token]/page.tsx` | Page publique |
| `app/(public)/devis/[token]/_actions/respond.ts` | Acceptation / refus |
| `app/(public)/devis/[token]/_components/devis-public-actions.tsx` | UI signature |
| `app/api/public/devis/[token]/pdf/route.ts` | PDF public par token |
| `supabase/migrations/002_sharing_acceptance.sql` | Migration partage |
