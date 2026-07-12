# ADR-001 : Source de vérité entre Airtable et Supabase

**Statut :** Accepté — puis **Airtable retiré** (voir Épilogue 2026-07-12)
**Date :** 2026-05-13
**Décideurs :** Tom (fondateur / dev), futur tech lead
**Projet :** DevisPro IA — 1minpro.com (MVP v0.2)

---

## Épilogue (2026-07-12) — Airtable retiré du produit

Supabase était **déjà** l'unique source de vérité (option A). Airtable n'était plus
qu'un miroir CRM en écriture seule : un `pushDevisToAirtable()` en fire-and-forget
recopiait chaque devis sauvegardé vers une table Airtable, pour une éventuelle équipe
ops/commerciale.

**Décision :** ce miroir est **supprimé** (code `lib/airtable.ts` + appel dans
`devis/_actions/save.ts` + variables `AIRTABLE_*`). Motif : **coût** (abonnement Airtable)
non justifié à ce stade (0 client payant, pas d'équipe ops consultant ce CRM). Aucune
donnée perdue : tout le contenu d'Airtable était une copie en aval de Supabase, qui
reste la source de vérité complète. Une vue CRM (Notion/HubSpot/table Supabase) pourra
être rebranchée plus tard sans toucher au produit, comme prévu par l'option A.

**Action manuelle restante (Tom) :** retirer `AIRTABLE_PAT`/`AIRTABLE_BASE`/`AIRTABLE_TABLE`
des variables Vercel et résilier l'abonnement Airtable.

---

## Contexte

DevisPro IA génère des devis pour artisans via une chaîne de 11 agents IA. Le stack actuel :

- **Frontend :** Next.js déployé sur Vercel (`1minpro.vercel.app`)
- **Base produit :** Supabase Postgres (`irzihylsnarurafaqrwx`)
- **CRM :** Airtable (`appLlF0BJ62kwA43V`)
- **Agents IA :** 11 agents orchestrés depuis le frontend

Aujourd'hui, les mêmes entités métier (artisans, prospects, devis générés, statuts commerciaux) existent partiellement dans les deux systèmes sans contrat clair. C'est viable à l'échelle d'un MVP v0.2, mais cela crée déjà trois problèmes :

1. **Divergence silencieuse.** Un statut modifié dans Airtable n'apparaît pas en base produit, et inversement. Le bug ne se voit qu'au moment d'un litige client.
2. **Logique métier dupliquée.** Les règles de validation (TVA, marges, plafonds) commencent à exister dans le code Next.js *et* dans des automations Airtable.
3. **Plafond Airtable.** À 50 000 lignes / base sur le plan Pro, à raison de 10–20 devis/artisan/mois et de quelques milliers d'artisans visés, le plafond est atteignable en 12–18 mois.

La décision doit être prise **maintenant**, avant que la base de devis produits ne dépasse quelques milliers de lignes. Une migration coûte exponentiellement plus cher après.

## Décision

**Supabase devient la seule source de vérité pour toutes les données produit** (artisans, devis, exécutions d'agents, événements, facturation à venir). **Airtable reste une vue CRM en lecture-écriture pour l'équipe ops/commerciale**, synchronisée depuis Supabase via une fonction Edge ou une intégration tierce (n8n, Make, Sequin).

Concrètement :
- Toutes les écritures côté app (génération de devis, signup artisan, exécution d'agent) écrivent dans Supabase.
- Une synchronisation **Supabase → Airtable** réplique les entités CRM-pertinentes (artisan, lead, devis envoyé) dans Airtable.
- Les modifications faites côté Airtable (notes commerciales, tags, statut pipe) sont **soit interdites sur les champs partagés**, soit re-synchronisées via webhook Airtable → endpoint Supabase, jamais en édition directe d'un champ aussi présent dans l'app.

## Options considérées

### Option A : Supabase source de vérité, Airtable miroir CRM (recommandée)

| Dimension | Évaluation |
|-----------|------------|
| Complexité | Moyenne — il faut un job de sync |
| Coût | Faible — Supabase Pro + Airtable Team existants suffisent |
| Scalabilité | Haute — pas de plafond Supabase à l'échelle visée |
| Familiarité équipe | Bonne — déjà majoritairement sur Supabase |
| Réversibilité | Bonne — Airtable reste, on peut le remplacer plus tard sans toucher au produit |

**Pour :**
- Une seule logique métier dans le code app (validations TVA, calculs, états)
- Postgres permet contraintes, transactions ACID, RLS pour multi-tenant
- Vector store (`pgvector`) déjà disponible pour les agents IA
- Les automations Airtable (relances, segmentation) restent disponibles côté commercial

**Contre :**
- Coût initial d'un job de sync robuste (1–2 semaines de dev + monitoring)
- Risque de désynchronisation en cas de coupure réseau → besoin d'idempotence et de retry

### Option B : Airtable source de vérité, Supabase cache produit

| Dimension | Évaluation |
|-----------|------------|
| Complexité | Faible au début, élevée à 12 mois |
| Coût | Élevé à terme — facturation Airtable au lookup |
| Scalabilité | Faible — plafond 50k lignes, latence API > 200 ms |
| Familiarité équipe | Bonne court terme |
| Réversibilité | Mauvaise — re-modéliser un schéma produit depuis Airtable est douloureux |

**Pour :**
- L'équipe ops modifie la donnée directement, pas de friction
- Pas de schéma à inventer pour le MVP

**Contre :**
- Plafond de lignes atteint en 12–18 mois aux trajectoires visées
- Pas de contraintes d'intégrité (FK, UNIQUE) — bugs garantis
- Latence API Airtable (~200 ms par appel, rate-limit 5 req/s/base) incompatible avec une chaîne de 11 agents IA
- Multi-tenant impossible proprement

### Option C : Statu quo — deux sources sans contrat

| Dimension | Évaluation |
|-----------|------------|
| Complexité | Faible aujourd'hui, ingérable dans 3 mois |
| Coût | Faible direct, élevé en dette technique |
| Scalabilité | Aucune |
| Réversibilité | Très mauvaise |

**Pour :** Aucun effort immédiat.
**Contre :** La divergence est déjà observable. Repousser la décision la rend juste plus chère.

## Analyse des trade-offs

L'arbitrage principal oppose **vitesse d'itération pour l'ops** (Airtable, option B) à **rigueur produit** (Supabase, option A).

Trois faits font pencher la balance vers A :

1. **Le produit est un générateur de devis légalement engageant.** TVA, mentions légales, signature électronique à venir — il faut des contraintes ACID. Airtable n'en a pas.
2. **11 agents IA en série.** Chaque appel Airtable ajoute 200 ms et un risque de rate-limit. Un devis qui enchaîne 5 agents avec 3 lookups CRM chacun = 3 secondes de latence inutile.
3. **Le multi-tenant arrive.** Dès qu'un artisan partage un compte avec un apprenti, il faut RLS — Postgres le fait nativement, Airtable ne le fait pas.

Option C n'est pas tenable au-delà de 6 mois. Option B coûte une migration douloureuse à 12–18 mois. Option A coûte 1–2 semaines de dev maintenant.

## Conséquences

**Devient plus facile :**
- Ajouter de nouvelles entités produit (factures, paiements Stripe, signatures)
- Implémenter le RLS multi-tenant
- Brancher un vector store `pgvector` pour mémoire des agents
- Auditer ce qui s'est passé sur un devis (traçabilité agents)

**Devient plus dur :**
- L'équipe commerciale doit accepter que certains champs Airtable sont en lecture seule
- Toute évolution de schéma demande une migration Supabase, pas un clic Airtable

**À revisiter :**
- Dans 6 mois : la sync tient-elle la charge ? Garder n8n/Make ou écrire un worker dédié ?
- Dans 12 mois : Airtable est-il encore nécessaire, ou Linear/Notion/HubSpot remplacent la vue CRM ?

## Plan d'action

1. [ ] **Geler le schéma Airtable actuel** — exporter snapshot CSV, documenter chaque table dans `docs/airtable-schema.md`
2. [ ] **Aligner le schéma Supabase** — créer les tables `artisans`, `devis`, `agent_runs`, `events` avec les contraintes manquantes (FK, UNIQUE, CHECK)
3. [ ] **Activer RLS sur Supabase** — politiques par `artisan_id` même si pas encore multi-utilisateur
4. [ ] **Écrire le job de sync Supabase → Airtable** — Edge Function déclenchée par triggers Postgres (`pg_net` ou Supabase Realtime) — idempotente, avec table `sync_log`
5. [ ] **Migrer les écritures app** — pointer toutes les routes Next.js sur Supabase, plus aucune écriture Airtable directe depuis le code app
6. [ ] **Communiquer à l'équipe ops** — quels champs sont éditables côté Airtable, lesquels ne le sont plus
7. [ ] **Monitoring** — métrique "lag de sync" + alerte si > 5 min, dashboard simple
8. [ ] **Test de charge** — simuler 1 000 devis générés en 1 h, vérifier qu'Airtable suit
9. [ ] **Réviser cet ADR dans 6 mois** avec les chiffres réels

---

*Document généré par la skill `engineering:architecture`. À faire valider par l'équipe avant passage en `Accepted`.*
