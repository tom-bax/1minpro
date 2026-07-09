# 🗺️ ROADMAP — 1minpro

SaaS de génération de devis IA pour artisans (module plaquiste prioritaire).
Live : **https://1minpro.com** · Repo `PapySalace/1minpro` · branche `master` · Vercel.

> Étapes manuelles (migrations, Vercel, DNS) → [DEPLOYMENT.md](DEPLOYMENT.md).
> Carte du code & invariants → [ARCHITECTURE.md](ARCHITECTURE.md).
> Analyse concurrentielle complète → [COMPETITION.md](COMPETITION.md).

---

## 🧭 Positionnement (issu de l'analyse concurrentielle)

**Le « devis IA en 1 min » n'est PAS un différenciateur** — Obat (leader), Vertuoza,
Devizly, Costructor le font déjà. Le marché a convergé vers *devis IA + facturation +
paiement + mobile*. Le fossé de 1minpro doit venir d'un **wedge net**, pas de la parité.

**Wedge visé** : *« le devis IA calibré sur TES prix, depuis une photo, signé et payé
— pour LE plaquiste »*, puis élargir métier par métier.

Cela réoriente les priorités : **mobile/offline**, **photo→devis** et **freemium**
remontent ; le multi-métiers et le chantier attendent qu'un vertical soit gagné.
Menaces à surveiller : **Costructor** (freemium IA, 140k users), **Obat**, **Vertuoza**.

---

## ✅ Livré

**Foundation** — Next.js 15 (RSC), TS strict, Tailwind + shadcn v4, auth Supabase (email/magic link/Google), schéma + RLS (`profiles`, `clients`, `devis`, `agent_runs`), module plaquiste (migration 001).

**Moteur** — `generateDevis()` (Anthropic tool_use, rate-limit Upstash 20/24h, prompt calibré catalogue), **totaux calculés serveur** (`lib/devis/totals`), TVA légale FR, chatbot de modification (diff-engine + versioning), PDF juridiquement conforme.

**Phase 1 — boucle commerciale** — envoi (`shareDevis` + Resend), page publique `/devis/[token]`, acceptation/refus signés en ligne (art. 1367), timeline de statut, devis figé après décision (migration 002).

**Phase 2 — Stripe** — checkout, portail, webhook signé, gating essai (`TRIAL_DEVIS_LIMIT`), page `/app/abonnement` (migration 003).

**Phase 3 (partiel) & durcissement**
- Garde-fous coût/sûreté IA : rate-limit chat, validation Zod des sorties, prompt caching, requêtes parallèles (#9)
- Cache PDF public ETag→304 (#10) · validation d'env typée & câblée (#11)
- Restructuration **par domaines** `lib/{ai,devis,billing,tva}` + `docs/ARCHITECTURE.md` (#16)
- **Relances automatiques** des devis sans réponse — cron + logique testée (#12) ⏳ *migration 004 à appliquer*
- **CI GitHub Actions** (lint + test + build) sur chaque PR
- **Facturation — couche métier** : acompte/solde/avoir TVA-correct, numérotation légale, immuabilité (#17) ⏳ *migration 005 à appliquer*
- **Brand kit 1minpro** : app + landing + auth (dark-first, tokens) (#19) + PDF & emails (#20)
- **Workflow de session** token-cheap `npm run preflight` / `wrap` (#18)

Qualité : **103 tests** Vitest, lint 0 appliqué au build, CI verte.

---

## 🔜 À venir

### Facturation — partie 2/2 (prochaine)
Server actions d'émission (via RPC `next_facture_numero`), génération **PDF facture**, UI `/app/factures`, bouton « Facturer » sur devis accepté. *Prérequis : migration 005 appliquée.*
Puis **Factur-X** (PDF/A-3 + XML) pour l'échéance légale 2026/2027.

### Priorités réorientées (audit produit + analyse concurrentielle)

**Le wedge d'abord** (ce qui différencie vraiment) :
- **Photo → devis** mis en avant (la vision, quand tous font la voix) — atout déjà en démo
- **Mobile-first + offline** — attaque la faiblesse du leader (Obat n'a pas l'offline) ; table-stakes terrain
- **Freemium d'acquisition** (tier gratuit limité) — Costructor/Devizly prouvent que la gratuité = barrière d'entrée nulle
- Message **« l'IA qui connaît TES prix »** (calibrage réel vs biblios statiques)

**Boucle argent (continuer)** :
- Facturation partie 2/2 · **Attestation TVA simplifiée** signée · **Paiement d'acompte en ligne** (virement/open banking) · facture électronique 2026 dans l'offre de base
- **Sentry** · 4 stats simples (CA signé, taux d'acceptation, panier moyen, délai de réponse)

**À différer (après avoir gagné le vertical plaquiste)** :
- Multi-métiers, tier Équipe (ouvriers + coût horaire), rentabilité chantier, assistant pré-comptable
- Exp : pack visibilité (site + logo + print)

---

## 🧱 Boucle de partage (rappel)

```
Artisan /app/devis/[id] ─ shareDevis() ─▶ 📧 Client
Client  /devis/[token]  ─ respondToDevis() (accepte/refuse signé) ─▶ 📧 Artisan
```
Surface publique = client `service_role` (`lib/supabase/admin`) borné par `share_token` (256 bits) + expiration + statut. Jamais de RLS anonyme en écriture.
