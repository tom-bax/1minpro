# 🚀 Go-live 1minpro — checklist pas-à-pas (~15 min)

Ce guide fait passer `master` (vert, CI OK) à **prod fonctionnelle**. Les étapes 1-2
sont **manuelles** (elles touchent la base et les secrets prod — hors périmètre agent).

> Réf. : périmètre & Definition of Done → [`../SPEC.md`](../SPEC.md) · détail migrations/env → [`DEPLOYMENT.md`](DEPLOYMENT.md).

---

## 1. Base de données Supabase

> ⚠️ **Cette section a été réécrite le 2026-09-06.** Elle donnait auparavant des
> fragments SQL à coller, à partir de la migration **004**. Ça supposait une base
> déjà en place. **Sur un projet Supabase NEUF, ça laissait la base cassée** :
> `005` référence `public.profiles`, qui n'existait pas encore. Et il manquait
> `007`, `008` et `009` — dont la colonne `tva_intra`, sans laquelle **aucune
> facture ne peut être imprimée en PDF** (défaut corrigé en #128).
>
> La source de vérité est `supabase/migrations/` : **dix fichiers, `000` à `009`,
> à appliquer dans l'ordre.** Ne plus recopier de SQL depuis ce document.

### Le chemin recommandé — la CLI

```bash
npx supabase link --project-ref <ref-du-projet>   # demande le mot de passe de la base
npx supabase db push
```

`db push` applique `supabase/migrations/` dans l'ordre et retient ce qui est déjà
passé. C'est la seule méthode qui ne peut pas en oublier une.

### Le chemin sans mot de passe — un seul copier-coller

`db push` réclame le mot de passe de la base. Si tu ne l'as pas sous la main, le
dashboard suffit et ne demande rien :

**SQL Editor → New query** → coller **`supabase/base-complete.sql`** en entier →
**Run**.

Ce fichier est **généré** à partir des dix migrations (`npm run sql:consolide`),
et un test échoue si le dépôt en ajoute une sans le régénérer. C'est ce qui
empêche la dérive qui avait périmé ce document : plus de liste à tenir à jour à
la main.

Toutes les migrations sont **rejouables** depuis #124 (`create table if not
exists`, `drop policy if exists` avant chaque `create policy`) : l'exécuter deux
fois n'abîme rien. Les `NOTICE … skipping` de PostgreSQL sont normaux, ce sont
ces garde-fous qui jouent.

### Répétition générale, faite pour de vrai

Ce chemin n'est pas supposé. Le 2026-09-06, le schéma `public` a été vidé puis
remis à l'état d'un projet Supabase neuf (vide, avec les droits par défaut), et
**`base-complete.sql` y a été appliqué seul**. Résultat :

```
tables attendues                : 11 / 11
profiles.tva_intra              :  1 / 1     ← sans elle, aucune facture imprimable
declencheur on_auth_user_created:  1 / 1     ← sans lui, comptes sans profil
fonctions RPC                   :  2 / 2
tables avec RLS                 : 11 / 11
```

Puis le jeu d'essai a été posé et **le produit entier a tourné sur cette base** :
`verify:rls` = 0, `verify:ui:app` = 0 (inscription, connexion, catalogue, devis,
signature client, facturation, avoir, les trois PDF).

### Vérifier que la base est complète

Dans le SQL Editor. Les trois requêtes doivent renvoyer **11**, **1** et **1** :

```sql
-- 11 tables
select count(*) from information_schema.tables
 where table_schema = 'public'
   and table_name in ('profiles','clients','devis','devis_versions','devis_compteurs',
                      'prestations_catalogue','materiaux','agent_runs','factures',
                      'facture_compteurs','prix_observations');

-- la colonne sans laquelle aucune facture ne s'imprime (migration 009)
select count(*) from information_schema.columns
 where table_name = 'profiles' and column_name = 'tva_intra';

-- le déclencheur qui crée le profil à l'inscription (migration 000)
select count(*) from pg_trigger where tgname = 'on_auth_user_created';
```

Si la troisième renvoie **0**, chaque nouvel artisan aura un compte **sans
profil** : tous ses écrans afficheront « tes informations n'ont pas pu être
chargées », sans qu'aucune page ne plante. C'est la panne la plus discrète du
produit — le parcours d'inscription de la suite la détecte (#137).

### Réglages du projet Supabase

- **Authentication → URL Configuration → Site URL** : l'URL de production
  (`https://1minpro.com`), **jamais** `localhost` — c'est l'un des trois bugs
  qui avaient bloqué la connexion pendant des semaines.
- **Redirect URLs** : ajouter `https://1minpro.com/api/auth/callback`.

## 2. Variables d'environnement Vercel

**Settings → Environment Variables** (Production).

> ⚠️ Sur un projet Supabase **recréé**, les trois premières changent de valeur.
> Les recopier depuis **Supabase → Project Settings → API**, puis **redéployer** :
> tant que Vercel pointe l'ancien projet, le site répond `200` sur toutes les
> pages et le produit est **totalement inutilisable** — ni connexion, ni devis,
> ni catalogue. C'est l'état dans lequel il est depuis plusieurs jours, et
> `npm run verify:prod` le dit en une ligne.

### Deux chemins, et l'un évite tout copier-coller de clé

**A — l'intégration Vercel ↔ Supabase.** Vercel → *Storage / Marketplace* →
Supabase → créer le projet **depuis Vercel**. Les variables sont posées et
synchronisées automatiquement : **aucune clé ne transite par un copier-coller**,
donc aucune chance d'en coller une de travers — ce qui est déjà arrivé ici, un
caractère non-Latin1 ayant cassé la connexion pendant des semaines.

L'intégration pose les **nouveaux** noms Supabase
(`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`) et non les
historiques. Depuis #148, l'application **accepte les deux** : voir
`src/lib/supabase/noms-de-cles.ts`.

À savoir avant de choisir : le projet doit être **créé depuis Vercel** (on ne
peut pas y rattacher un projet Supabase existant), et sa propriété suit le
compte Vercel. Le tarif est identique.

**B — à la main.** Créer le projet sur supabase.com, puis recopier les trois
valeurs ci-dessous depuis *Project Settings → API*. Plus de liberté, mais trois
secrets manipulés.

---

**Sans elles, rien ne marche** — le reste du tableau est du confort.

| Variable | Sans elle |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | l'application refuse de démarrer (validée par `lib/env.ts`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | idem. Publique par nature : elle part dans le bundle du navigateur |
| `SUPABASE_SERVICE_ROLE_KEY` | le **devis partagé** ne s'ouvre plus : la page lit le devis avec le client admin. Le client de l'artisan ne peut donc plus signer. Techniquement facultative, en pratique indispensable |
| `ANTHROPIC_API_KEY` | plus aucun devis n'est généré — c'est le produit |

**Optionnelles, chacune skip-gracieuse** (absente = fonction éteinte, jamais de plantage) :

| Variable | Débloque |
|---|---|
| `RESEND_API_KEY` | l'envoi du devis par courriel, et la notification « ton client a accepté ». Sans elle, l'artisan doit copier le lien lui-même — l'écran le lui dit, et `agent_runs` le trace (#134) |
| `RESEND_FROM` | l'adresse d'expédition (défaut : `1minpro <devis@1minpro.com>`) |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | l'abonnement. `npm run verify:stripe` confronte le tarif Stripe à l'offre affichée |
| `CRON_SECRET` | les relances automatiques (`/api/cron/relances`) + vérifier **Settings → Cron Jobs** ≥ 1/jour |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | la limitation de débit (déjà supprimée une fois par mégarde → 500 sur la génération) |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | le monitoring serveur et navigateur (souvent le même DSN) |
| `NEXT_PUBLIC_SITE_URL` | l'origine utilisée dans les liens de partage, si l'auto-détection ne suffit pas |

Source maps Sentry : `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`.

→ **Redéployer** après ajout (Deployments → Redeploy).

---

## 3. Déploiement

Le push sur `master` déclenche le déploiement Vercel. Si l'auto-deploy est désactivé
(les checks PR montrent « Canceled »), lancer un **Redeploy** manuel du dernier commit `master`.

---

## 4. Smoke-test end-to-end (valide la Definition of Done)

**D'abord les deux contrôles automatiques** — ils coûtent une minute et évitent
de chercher à la main une panne qu'une commande nomme :

```bash
npm run verify:deploy   # la prod sert-elle bien le SHA de master ?
npm run verify:prod     # la base répond-elle ? aucune table n'est-elle ouverte ?
```

`verify:prod` lit l'URL et la clé publique **depuis le bundle servi** : il
mesure ce que voit un visiteur, sans secret et sans configuration.

Puis, sur l'URL de prod, en compte **neuf** :

- [ ] **Signup** (email ou Google) → à la 1ʳᵉ connexion, redirection auto vers **`/app/demarrer`** (first-run).
- [ ] **Étape 1 — taux horaire** : `/app/profil` → renseigner le taux → enregistrer.
- [ ] **Étape 2 — import prix** : `/app/prestations` → coller une grille tarifaire → « Analyser » → vérifier la table de revue → « Ajouter au catalogue ».
- [ ] **Étape 3 — devis calibré** : `/app/devis/nouveau` → le bandeau « prix non configurés » a **disparu** → décrire un chantier → générer → **vérifier que les prix du devis = tes prix importés** (pas des tarifs génériques). ✅ *c'est le wedge*
- [ ] **Envoi** : ouvrir le devis → « Envoyer » (email Resend si configuré, sinon lien public).
- [ ] **Signature client** : ouvrir `/devis/[token]` en navigation privée → accepter/refuser → le statut se met à jour côté artisan.
- [ ] **Facture** : sur un devis accepté → « Facturer » → **ouvrir le PDF**. Ne pas s'arrêter au message de succès : la facture est restée impossible à imprimer pendant des mois derrière un écran rassurant (#128). Le PDF doit s'ouvrir, avec SIRET et mentions légales.
- [ ] **Correction** : sur cette facture → « Corriger » → un avoir est émis et la facture passe « annulée » (#132).
- [ ] **Dashboard** : `/app` affiche les 4 stats + l'indicateur « Prix corrigés vs l'IA ».
- [ ] **Sentry** (si DSN) : provoquer une erreur → elle remonte sous ~1 min.

---

## 5. Rollback

- **Code** : `git revert <sha>` du commit fautif sur `master` → redeploy (Vercel garde aussi l'historique des déploiements → « Promote » un ancien build).
- **Migrations** : pas de rollback auto. Les migrations sont **rejouables** (#124),
  donc une seconde application ne casse rien ; en revanche rien ne défait une
  table créée. Sur un projet neuf, le repli est de le recréer.
  ⚠️ **Jamais de `drop table` sur `factures`** dès qu'une facture a été émise :
  une facture est un document comptable, elle ne se supprime pas — elle
  s'annule par un avoir.
