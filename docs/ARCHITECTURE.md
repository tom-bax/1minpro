# 🏛️ Architecture — 1minpro

> Carte de référence du code. À lire avant tout gros chantier ; à mettre à jour
> quand un domaine apparaît ou qu'un invariant change.
> Dernière mise à jour : 2026-07-19 (expérience publique « compagnon de chantier »).

## Vue d'ensemble

SaaS de génération de devis IA pour artisans du BTP français.
Next.js 15 App Router · Supabase (auth + DB + RLS) · Anthropic · Stripe · Resend · Vercel.

```
src/
  app/
    (app)/app/          Routes authentifiées (devis, prestations, profil, abonnement)
    (public)/           Landing, auth, page publique /devis/[token]
    api/                Route handlers (chat, pdf, stripe, cron, public)
  components/           ui/ (shadcn) · app/ · chat/ · marketing/ · pdf/
  lib/                  ← LOGIQUE MÉTIER, organisée par domaine (voir ci-dessous)
  types/                Types + schémas Zod UNIQUEMENT — jamais de logique
supabase/migrations/    Migrations SQL numérotées (001…)
```

## Expérience publique

La landing, la démo, l’authentification, les pages légales et le devis partagé suivent la même direction « compagnon de chantier » : mobile d’abord, produit visible immédiatement, action principale vers `/demo`, puis création de compte sans rupture visuelle. Les règles complètes, tokens, promesses autorisées et péages de livraison vivent dans [`docs/WEB-EXPERIENCE.md`](./WEB-EXPERIENCE.md).

## Domaines (`src/lib/`)

| Domaine | Contenu | Extension prévue (roadmap) |
|---|---|---|
| `ai/` | `config.ts` (**source unique** modèle + budgets tokens), `prompts.ts`, `chat/` (diff-engine, tools) | Multi-métiers : un prompt par métier, sélectionné par `profiles.metier` |
| `devis/` | `totals.ts` (calcul serveur), `statuts.ts` (cycle de vie), `share.ts` (partage public), `relance.ts` (relances auto) | — |
| `facturation/` | `types.ts`, `statuts.ts` (cycle facture), `from-devis.ts` (acompte/solde/avoir — TVA préservée), `numerotation.ts`, `mentions.ts` (mentions légales) | **Situations** d'avancement ; **Factur-X** (PDF/A-3 + XML, échéance légale 2026-2027) ; actions + PDF + UI |
| `billing/` | `stripe.ts` (client), `subscription.ts` (gating essai/Pro) | Tier Équipe (sièges, coût horaire par ouvrier) |
| `tva/` | `rules.ts` — règles légales françaises (5,5 / 10 / 20 %) | Attestation TVA simplifiée signée ; autoliquidation sous-traitance |
| `supabase/` | `server.ts` (SSR), `client.ts` (browser), `admin.ts` (service_role) | — |
| racine | `env.ts` (validation paresseuse), `email.ts`, `ratelimit.ts`, `url.ts`, `utils.ts` | `email.ts` → dossier `email/` si les templates se multiplient |

## Invariants (à ne JAMAIS casser)

1. **L'IA ne calcule aucun montant.** Toute sortie du modèle passe par
   `lib/devis/totals.ts::computeTotals` côté serveur, après validation Zod
   (`DevisToolOutputSchema`) qui rejette prix négatif, TVA hors barème, etc.
2. **Statuts = `lib/devis/statuts.ts`.** Pas de littéral `"envoye"` en dur ;
   les transitions passent par le cycle défini (`canTransition`, `isStatutFinal`).
   Un devis accepté/refusé est figé (chat désactivé, pas de relance).
3. **Modèle IA = `lib/ai/config.ts`.** Un seul endroit pour changer de modèle
   ou de budget tokens. Prompt caching (`cache_control`) obligatoire sur les
   system prompts longs.
4. **Skip gracieux.** Resend, Upstash, Stripe, Sentry sont optionnels :
   leur absence dégrade la feature, ne crashe jamais l'app. Seul le couple
   Supabase public (URL + anon key) est requis (`lib/env.ts`).
5. **Surface publique par token.** `/devis/[token]` et `/api/public/*` utilisent
   le client `service_role` (`supabase/admin.ts`) — sécurité = token 256 bits +
   expiration + statut, jamais une RLS anonyme en écriture. Le service_role ne
   sort JAMAIS de ce périmètre.
6. **Défense en profondeur.** La RLS protège, mais les handlers vérifient aussi
   l'ownership explicitement (`artisan_id === user.id`).
7. **Toute logique pure est testée** (Vitest) et le lint est bloquant au build.

## Coût IA — garde-fous en place

- Rate-limit Upstash **partagé** génération + chat : 20 appels / 24 h / artisan.
- Gating essai gratuit (`TRIAL_DEVIS_LIMIT` devis) appliqué à la génération.
- Historique de chat borné (`AI_CHAT_MAX_HISTORY`), entrées validées.
- Sorties IA bornées (`MAX_LIGNES_DEVIS`).

## Roadmap produit (résumé de l'audit 2026-07)

```
P0  Facturation (acompte/situation/solde) · Attestation TVA signée · Sentry
P1  Paiement d'acompte en ligne (virement) · Factur-X (loi 2026/27) · 4 stats simples
P2  Multi-métiers via bibliothèques de prix · Tier Équipe (ouvriers, coût horaire)
P3  Rentabilité chantier · Assistant pré-comptable · Connexion bancaire
Exp Pack visibilité (site + logo + print) — service productisé, à tester sur 10 clients
```

Règle de priorisation : tout ce qui renforce « le devis se fait en 1 minute et
l'argent arrive plus vite » passe en premier.
