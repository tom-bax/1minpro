# Sécurité — Row Level Security (RLS)

> Ce document existe parce qu'un défaut RLS ne se voit **ni** dans les tests,
> **ni** à l'écran, **ni** dans les logs. Le SQL est valide, l'application
> fonctionne, et la donnée sort quand même.

## Le modèle d'accès de 1minpro, en une page

| Chemin | Client Supabase | Rôle Postgres | Ce qui protège |
|---|---|---|---|
| Pages `(app)/**`, Server Actions | `lib/supabase/server` (SSR) | `authenticated` | **RLS** — `auth.uid() = artisan_id` |
| Navigateur | `lib/supabase/client` | `anon` | **RLS** — et aucun `.from()` n'y est émis : ce client ne sert qu'à l'authentification |
| Partage public `/devis/[token]`, PDF public, cron | `lib/supabase/admin` | `service_role` | **contourne RLS** — la vérification est faite dans le code : correspondance **exacte** du token, expiration, statut |

Deux conséquences à ne jamais perdre de vue :

1. **La clé `anon` est publique.** Elle part dans le bundle envoyé au navigateur.
   Elle n'est pas un secret : elle désigne un rôle, elle ne prouve rien. Tout ce
   que RLS laisse passer au rôle `anon` est lisible **par n'importe qui**, avec
   un simple appel à `https://<projet>.supabase.co/rest/v1/<table>`.
2. **Une policy est un filtre de LIGNES, pas une exigence sur l'appelant.**
   C'est la confusion qui a produit le défaut ci-dessous.

## Le défaut corrigé par la migration 008

`schema.sql` (aujourd'hui `migrations/000_schema_initial.sql`), puis `002_sharing_acceptance.sql`, portaient :

```sql
create policy "devis public read by token" on public.devis for select
  using (share_token is not null
         and (share_expires_at is null or share_expires_at > now()));
```

Le commentaire annonçait « restreinte au token non expiré ». **Le prédicat ne
compare aucun token.** Il est vrai pour toute ligne qui *possède* un token
valide — donc pour tout appelant, identiquement. Deux effets, cumulés :

- le rôle `anon` pouvait lire **tous les devis partagés de tous les artisans** ;
- les policies permissives se cumulant par **OU**, un artisan authentifié le
  pouvait aussi sur les devis de ses confrères.

Données concernées : identité et coordonnées du client final, adresse du
chantier, contenu chiffré du devis, signature.

`008_rls_partage_public.sql` la supprime. Aucun accès légitime n'en dépendait :
les quatre lectures publiques par token passent par `service_role`.

## Deux vérifications, et elles ne disent pas la même chose

### 1. Le SQL du dépôt — automatique, à chaque exécution de la suite

```bash
node scripts/verify-rls.mjs --tableau
```

Rejoue les migrations `000` → `008` **dans l'ordre**, calcule l'état
**final** des policies et échoue si une seule ouvre des lignes sans rattacher la
ligne à l'appelant (`auth.uid()`, `auth.jwt()`). Sort en `1` au moindre défaut.

L'analyseur (`scripts/lib/rls-audit.mjs`) est couvert par
`src/lib/supabase/rls-audit.test.ts`, qui lui redonne **le prédicat fautif exact**
et exige qu'il échoue : un audit incapable de dire non ne prouve rien quand il
dit oui.

Une ouverture délibérée reste possible, mais elle doit être écrite juste
au-dessus du `create policy` — sinon elle échoue :

```sql
-- rls-audit: ouverture assumee — barème public, aucune donnée nominative
```

### 1 bis. Une vraie base, en local — automatique aussi

```bash
npx supabase start
node scripts/db-local.mjs --reinitialiser
node scripts/db-local.mjs --auditer-rls   # lit pg_policies sur la VRAIE base
node scripts/db-local.mjs --sonder-anon   # requête HTTP réelle en rôle anon
```

`--auditer-rls` lit ce que **Postgres applique**, pas ce que le dépôt écrit.
`--sonder-anon` interroge PostgREST avec la clé `anon`, exactement comme un
tiers — et commence par un **contrôle positif** : il pose délibérément une
policy ouverte, vérifie qu'`anon` lit bien une ligne, puis la retire. Sans ce
contrôle, un droit manquant ou un stack éteint produiraient le même silence
qu'une base étanche.

C'est ainsi que la 008 a été éprouvée **avant** d'être proposée en production.

### 2. La base de production — la seule qui compte vraiment

```bash
npm run verify:prod
```

Il ne demande **aucun secret** : seulement `NEXT_PUBLIC_SUPABASE_URL` et
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, deux valeurs déjà présentes dans le bundle
envoyé à chaque visiteur. Attendu : `production etanche`.

Il échoue bruyamment plutôt que de conclure à tort — environnement absent, hôte
injoignable, ou pointé sur un socle local.

#### À la main, si tu préfères voir le SQL

**Une migration présente dans le dépôt n'est pas une migration appliquée.**
Le dépôt ne sait pas ce que la base exécute réellement. À lancer dans le
**SQL Editor** du dashboard Supabase :

```sql
-- A. Toute table du schema public sans RLS = exposée au rôle anon.
select c.relname as table_sans_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
order by 1;

-- B. Toute policy dont NI le USING NI le WITH CHECK ne mentionne l'appelant.
select tablename, policyname, cmd, qual as using_, with_check
from pg_policies
where schemaname = 'public'
  and coalesce(qual, '')       not like '%auth.uid()%'
  and coalesce(qual, '')       not like '%auth.jwt()%'
  and coalesce(with_check, '') not like '%auth.uid()%'
  and coalesce(with_check, '') not like '%auth.jwt()%'
order by 1, 2;
```

**Attendu : les deux requêtes ne renvoient AUCUNE ligne.**

Si `B` renvoie `devis | devis public read by token`, la migration 008 n'est pas
appliquée : copier `supabase/migrations/008_rls_partage_public.sql` dans le SQL
Editor et l'exécuter. Elle est idempotente, et elle **lève une exception** si la
policy survit — elle ne peut donc pas mentir sur son résultat.

### Preuve de bout en bout — automatisée

```bash
npm run verify:prod
```

Elle n'a besoin d'**aucun secret** : l'URL du projet et la clé `anon` sont
extraites du **bundle servi en production**, c'est-à-dire de ce que le
navigateur de n'importe quel visiteur reçoit déjà. Le contrôle vérifie d'abord
que la base est joignable, puis seulement ensuite si `devis` est lisible sans
authentification.

L'ordre compte : **une base morte ne prouve pas que la policy est saine**, elle
prouve qu'on ne sait pas. Le verdict reste alors `indéterminé` — jamais
« fermé ». C'est la règle du dépôt appliquée à sa propre vérification.

> **Constaté le 2026-08-25** : `irzihylsnarurafaqrwx.supabase.co` — le projet
> servi par la production — **ne résout plus** (NXDOMAIN sur trois résolveurs
> indépendants). Le site répondait 200 partout, le déploiement était `READY`,
> les erreurs runtime à zéro : le produit était pourtant inutilisable, et la
> fuite invérifiable.

### La même chose à la main, si tu préfères



Depuis n'importe quel terminal, avec l'URL et la clé **anon** du projet (celles
du bundle navigateur, `Project Settings → API`) :

```bash
curl -s "https://<projet>.supabase.co/rest/v1/devis?select=id&limit=1" -H "apikey: <cle_anon>"
```

**Attendu : `[]`.** Toute ligne renvoyée est une fuite.

## La règle, pour la suite

> Un prédicat RLS qui ne mentionne pas l'appelant ne protège personne.

Quand une lecture doit être ouverte sans session, deux options — et une seule
est sûre par défaut : la faire passer par `service_role` côté serveur, où le
secret (le token) est **comparé**, plutôt que par une policy qui se contente de
constater que le secret existe.
