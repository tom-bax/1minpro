# 🚀 Déploiement & étapes manuelles — 1minpro

Source **unique** des actions hors-code nécessaires en production (migrations,
variables, cron, DNS). À tenir à jour quand une nouvelle étape manuelle apparaît.

Déploiement du code : automatique via Vercel à chaque push sur `master`.

---

## ⏳ Migrations DB en attente

Pas de Supabase CLI en local → **SQL Editor du dashboard Supabase** (New query → coller → Run).
Scripts idempotents (`if not exists` / `create or replace`), ré-exécutables sans risque.

| Migration | Effet | Statut |
|---|---|---|
| `supabase/migrations/004_relances.sql` | Colonnes `relances_count`, `derniere_relance_le` + index | ⏳ à appliquer |
| `supabase/migrations/005_facturation.sql` | Table `factures`, `facture_compteurs`, `next_facture_numero()`, trigger d'immuabilité, RLS | ⏳ à appliquer |
| `supabase/migrations/006_prix_observations.sql` | Table `prix_observations` (carburant du calibrage « TES prix ») + index + RLS | ⏳ à appliquer |

> Tant que **005** n'est pas appliquée, les server actions de facturation échoueront (table absente).
> **006** est optionnelle pour le fonctionnement : sans elle, la sauvegarde de devis marche quand même (le log de prix est skip-gracieux), mais le carburant du flywheel n'est pas collecté.

Vérification post-migration :
```sql
select column_name from information_schema.columns
  where table_name='devis' and column_name in ('relances_count','derniere_relance_le'); -- 2 lignes
select table_name from information_schema.tables
  where table_schema='public' and table_name in ('factures','facture_compteurs');        -- 2 lignes
select routine_name from information_schema.routines where routine_name='next_facture_numero'; -- 1 ligne
select table_name from information_schema.tables
  where table_schema='public' and table_name='prix_observations';                     -- 1 ligne
```

---

## ⏳ Activer les relances automatiques (Vercel)

Le cron `/api/cron/relances` (09:00 UTC) est déjà déclaré dans `vercel.json`.
- Ajouter `CRON_SECRET` (chaîne aléatoire longue, ex. `openssl rand -hex 32`) dans **Settings → Environment Variables**
- Vérifier **Settings → Cron Jobs** (le plan doit autoriser ≥ 1 cron/jour)
- Redéployer

Test manuel : `curl -H "Authorization: Bearer <CRON_SECRET>" https://1minpro.com/api/cron/relances`
→ JSON `{scanned, relaunched, ...}`. Sans le bon secret : `401`.

---

## Variables d'environnement Vercel (prod)

Requises : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`.
Optionnelles (skip gracieux si absentes) : `RESEND_API_KEY`, `RESEND_FROM`, `NEXT_PUBLIC_SITE_URL`,
`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`,
`STRIPE_WEBHOOK_SECRET`, `CRON_SECRET`, `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`.
> `RESEND_FROM` doit être un domaine **vérifié dans Resend** (SPF/DKIM). Contrat requis/optionnel : `src/lib/env.ts`.

## Stripe (manuel)
Créer un produit + prix récurrent → `STRIPE_PRICE_ID` ; webhook vers `/api/stripe/webhook` → `STRIPE_WEBHOOK_SECRET` ; `STRIPE_SECRET_KEY`.
Sans ces variables, le paiement est désactivé proprement (bouton off).

**Produit créé (mode test, 2026-07)** : « 1minpro Pro », **19,90 €/mois** récurrent →
`STRIPE_PRICE_ID = price_1TvLdMIR0yAyIiowpRE63ra7` (identifiant public, pas un secret).
Webhook à faire pointer sur `https://1minpro.com/api/stripe/webhook` avec **exactement** les
5 événements traités par le code (`api/stripe/webhook/route.ts`) : `checkout.session.completed`,
`customer.subscription.created`, `customer.subscription.updated`,
`customer.subscription.deleted`, `invoice.payment_failed`.

> ⚠️ **Un seul réglage manquant avant d'ouvrir les ventes.** Mesuré le 2026-08-24 via la CLI
> Stripe (mode live) : les quatre tarifs du compte ont `tax_behavior: unspecified` — la base
> de taxation n'a **jamais** été réglée. Ce n'est donc pas « taxes incluses » comme écrit
> précédemment ici : c'est *non réglé*, ce que `verifierOffreStripe()` refuse explicitement.
>
> Le montant, lui, est désormais réconcilié : `PRO_PRICE_EUR = 19.9` suit le tarif Stripe
> réel (« Pro mensuel », 19,90 €). Le « 29 € » qui figurait dans `plan.ts` n'a jamais existé
> côté Stripe — c'était un reliquat du codage en dur de `tarifs.tsx`.
>
> Reste à faire, une fois : régler le tarif en `tax_behavior: exclusive` et activer
> **Stripe Tax**. L'artisan paiera alors 19,90 € HT (≈ 23,88 € TTC), exactement ce qui lui est
> annoncé. Tant que ce n'est pas fait, `createCheckoutSession()` refuse d'ouvrir le paiement
> et nomme l'écart dans les journaux.
>
> ⚠️ `tax_behavior` ne se règle **qu'une fois** par tarif : préférer créer un tarif neuf
> plutôt que muter celui en place, et faire pointer `STRIPE_PRICE_ID` dessus.

**Prix affiché = source unique** : `src/lib/billing/plan.ts`. Ne jamais recoder un montant en
dur dans un composant — la landing et `/app/abonnement` lisent tous deux ce module.

## Sentry (manuel)
Monitoring skip-gracieux : **sans DSN, rien n'est envoyé** (aucun crash). Pour l'activer :
- Créer un projet Sentry (plateforme **Next.js**) → récupérer le DSN.
- Vercel → Environment Variables : `SENTRY_DSN` (erreurs serveur/cron) et `NEXT_PUBLIC_SENTRY_DSN` (erreurs navigateur). Souvent le même DSN.
- **Source maps (optionnel)** — pour dé-minifier les stack traces : `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` (build-time). Sans `SENTRY_AUTH_TOKEN`, l'upload est désactivé proprement, le build passe.
- Redéployer. Test : déclencher une erreur → elle apparaît dans Sentry sous ~1 min.

## Suivi de conversion — Vercel Web Analytics (manuel : 1 toggle)
Mesure d'audience **sans cookie ni identifiant persistant** → conforme aux lignes directrices
CNIL sur la mesure d'audience, donc **aucun bandeau de consentement requis** (cohérent avec la
direction de marque « pas de clutter »).
- **Activation** : Vercel → projet 1minpro → onglet **Analytics** → *Enable*. Gratuit à ce volume.
  Sans activation, le composant `<Analytics/>` est inerte (aucune donnée, aucun crash).
- **Code** : `<Analytics/>` dans `src/app/layout.tsx` (pages vues) + `trackConversion()` dans
  `src/lib/analytics.ts` (union fermée d'events, no-op silencieux si l'analytics échoue).
- **Events de conversion suivis** : `signup_completed`, `prestations_imported`, `devis_generated`,
  `devis_sent`, `devis_accepted`, `checkout_started`. Visibles dans Vercel → Analytics → Events.

## DNS — `1minpro.com/signup` peut renvoyer 404
Le domaine peut encore pointer vers un site **Hostinger Horizons** qui intercepte avant Vercel.
Dans Hostinger : désactiver le site Horizons **ou** basculer les nameservers sur `ns1.vercel-dns.com` / `ns2.vercel-dns.com`.
Le code (`/signup`, build) est correct.
