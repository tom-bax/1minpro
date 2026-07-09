# 🗺️ ROADMAP — 1minpro

SaaS de génération de devis IA pour artisans (module plaquiste prioritaire).
Live : **https://1minpro.com** · Repo `PapySalace/1minpro` · branche `master` · Vercel.

> Étapes manuelles (migrations, Vercel, DNS) → [DEPLOYMENT.md](DEPLOYMENT.md).
> Carte du code & invariants → [ARCHITECTURE.md](ARCHITECTURE.md).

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

### Autres (priorisées — cf. audit produit)
- **Attestation TVA simplifiée** signée avec le devis (10 % / 5,5 %) — feature à fort levier
- **Sentry** proprement réintégré (Next 15/webpack)
- **Paiement d'acompte en ligne** (virement / open banking, pas la CB)
- 4 stats simples (CA signé, taux d'acceptation, panier moyen, délai de réponse)
- **Multi-métiers** via bibliothèques de prix (à différer : nailer d'abord la conversion plaquiste)
- Tier Équipe (ouvriers + coût horaire chargé), rentabilité chantier, assistant pré-comptable
- Exp : pack visibilité (site + logo + print) — service productisé à tester sur 10 clients

---

## 🧱 Boucle de partage (rappel)

```
Artisan /app/devis/[id] ─ shareDevis() ─▶ 📧 Client
Client  /devis/[token]  ─ respondToDevis() (accepte/refuse signé) ─▶ 📧 Artisan
```
Surface publique = client `service_role` (`lib/supabase/admin`) borné par `share_token` (256 bits) + expiration + statut. Jamais de RLS anonyme en écriture.
