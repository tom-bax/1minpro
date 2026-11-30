# ✅ Prêt à vendre — ce qui reste à faire (actions manuelles)

État du **code** : prêt. Ce document liste **uniquement** ce qui ne peut pas être
fait sans tes accès (secrets, DNS, décisions commerciales).

---

## 0. 🔴 LA BASE DE DONNÉES N'EXISTE PLUS — rien d'autre ne compte

Le projet Supabase servi par la production, `irzihylsnarurafaqrwx.supabase.co`,
**ne résout plus** : NXDOMAIN sur trois résolveurs indépendants. Constaté le
2026-08-25, toujours vrai le 2026-09-05.

Conséquence : **ni connexion, ni devis, ni catalogue, ni PDF.** Le produit est
inutilisable, et aucun point ci-dessous n'a de sens tant que ce n'est pas réglé —
poser des clés Stripe sur une application sans base ne sert à rien.

**Rien ne le signalait** : le site répond 200 partout, le dernier déploiement est
`READY`, les erreurs runtime sont à zéro. C'est le soin apporté aux messages
d'erreur qui rend la panne invisible — une base morte produit des pages polies.
Un produit qui s'excuse a l'air en meilleur état qu'un produit qui plante.

Vérifier en une commande, à tout moment :

```bash
npm run verify:prod
```

### La remise en service

```bash
# 1. Créer un projet sur supabase.com, puis :
npx supabase link --project-ref <ref-du-nouveau-projet>
npx supabase db push        # applique 000 → 009 dans l'ordre
```

`db push` applique **tout** le schéma : depuis le 2026-09-05, le fichier
`schema.sql` est devenu `migrations/000_schema_initial.sql`. Avant ce
changement il vivait à côté des migrations et `db push` ne l'appliquait jamais —
sur un projet neuf, 001 partait sur une base sans tables et échouait en cascade.
Le piège n'attendait qu'une remise en service pour se manifester.

> **Vérifié le 2026-09-05**, pas supposé : les neuf migrations s'appliquent sur
> une base vierge, se rejouent sans erreur (empreinte des policies identique
> avant/après), et une sonde en rôle `anon` — avec contrôle positif — ne lit
> **aucune ligne** sur les neuf tables sensibles, base peuplée de 12 devis.

```bash
# 2. Vercel → Settings → Environment Variables (tous les environnements) :
#    NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
# 3. Redéployer, puis :
npm run verify:prod         # base joignable ? fuite RLS fermée ?
```

`verify:prod` répond aux deux questions d'un coup, et ne conclut jamais
« fermé » d'un silence : tant que la base ne répond pas, la fuite est
**invérifiable**, pas « probablement close ».

> La migration `008` ferme la faille de lecture publique des devis. Elle fait
> partie de `db push` : il n'y a plus rien à coller à la main.

---

Ordre recommandé ensuite : **1 → 2 → 3**. Les points 4-5 sont du confort.

---

## 0 bis. Une fois la base en service : vérifier l'étanchéité

**À faire avant d'ouvrir les ventes, et c'est la plus rapide : 3 minutes.**

Une policy RLS de `public.devis` autorisait la lecture de **tout devis portant
un lien de partage non expiré** — sans jamais comparer le lien. Comme la clé
`anon` est publique (elle part dans le bundle navigateur), n'importe qui pouvait
lire les devis partagés de **tous** les artisans : nom et coordonnées du client
final, adresse du chantier, montants, signature. Et les policies se cumulant par
OU, chaque artisan authentifié le pouvait aussi sur les devis des autres.

Le correctif (`supabase/migrations/008_rls_partage_public.sql`) part avec
`supabase db push` : il n'y a plus rien à coller à la main. Mais **le dépôt ne
sait pas ce que la base exécute** — d'où la vérification ci-dessous.

La migration est idempotente et **lève une exception** si la policy survit :
elle ne peut pas mentir sur son résultat. Elle a été **réellement exécutée** sur
un Postgres (socle local) avant de t'être proposée, et rejouée pour vérifier
qu'un second passage ne change rien.

Une commande rend le verdict, **sans rien configurer** :

```bash
npm run verify:prod
```

Elle lit l'URL et la clé `anon` dans le **bundle servi en production** — deux
valeurs publiques par conception, déjà envoyées à chaque visiteur — et sonde les
neuf tables sensibles. Attendu : `étanchéité — 9 tables sensibles, aucune
lisible`.

Elle refuse de conclure si la base ne répond pas : un « rien ne sort » obtenu
d'une adresse morte ressemble trait pour trait à une base parfaitement étanche.

Aucun accès légitime n'en dépendait : les quatre lectures publiques par lien
passent par le client `service_role`, qui compare le token pour de vrai.

---

## 1. 🔴 Encaisser des paiements — Stripe

Sans ces 3 variables, le bouton « Passer au plan Pro » est désactivé
proprement, mais **personne ne peut payer**.

| Variable | Où la trouver |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe → Développeurs → Clés API → clé **secrète** |
| `STRIPE_PRICE_ID` | déjà créé en test : `price_1TvLdMIR0yAyIiowpRE63ra7` |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Webhooks → ton endpoint → « Signing secret » |

**Webhook à créer** : `https://1minpro.com/api/stripe/webhook`, avec **exactement**
les 5 événements traités par le code :
`checkout.session.completed`, `customer.subscription.created`,
`customer.subscription.updated`, `customer.subscription.deleted`,
`invoice.payment_failed`.

Poser les 3 variables dans **Vercel → Settings → Environment Variables** (tous
les environnements), puis **redéployer**.

> **Ce qu'il faut vérifier au test avec la carte `4242 4242 4242 4242`** : que
> l'abonnement passe bien à « Pro » **dans l'application** après le paiement, pas
> seulement dans Stripe. C'est le webhook qui fait la bascule, en retrouvant
> l'artisan par son `stripe_customer_id`. Ce rattachement est désormais vérifié
> avant le paiement, et le webhook sait se rattraper via `client_reference_id`
> s'il manque — un événement qui ne correspondrait à aucun profil part dans
> Sentry en `error`. **Si tu vois cette alerte, un artisan a payé sans être
> activé** : c'est la seule qui justifie une intervention immédiate.
>
> Une **panne de base**, elle, ne produit plus cette alerte : elle fait répondre
> 5xx, et Stripe rejoue l'événement de lui-même. Auparavant le code répondait
> 200 dans ce cas — or un événement acquitté ne revient jamais, donc
> l'activation était perdue pour de bon.

> **Test → Live.** Avec des clés `sk_test_`, la prod tourne en mode test : idéal
> pour valider le parcours (carte `4242 4242 4242 4242`), mais **aucun vrai
> client ne peut payer**. Rebasculer les 3 variables sur les clés Live une fois
> le parcours validé.

### ✅ Décision prise le 2026-08-24 : **HT**, avec TVA automatique côté Stripe

L'offre reste affichée **hors taxes** — usage B2B, et la cible est
professionnelle. `PRO_PRICE_BASIS` vaut déjà `"HT"` : **aucun code à changer**.

**Ce qui reste à faire, une seule fois, dans le dashboard Stripe :**

1. régler le tarif du plan Pro en `tax_behavior: exclusive` (« hors taxes ») ;
2. activer **Stripe Tax** pour que la TVA soit calculée et ajoutée.

L'artisan paiera alors **29 € HT (≈ 34,80 € TTC)**, exactement ce qui lui est
annoncé. Tant que le tarif Stripe reste « taxes incluses » ou non réglé,
`createCheckoutSession()` **refuse d'ouvrir le paiement** et écrit le détail
exact dans les journaux : l'incohérence se voit au premier essai, elle ne coûte
plus ~17 % pendant des mois.

### Ce que le compte Stripe contient vraiment (mesuré le 2026-08-24)

**Le tarif de 1minpro est juste.** `price_1TvLdMIR0yAyIiowpRE63ra7`, sur le
produit « 1minpro Pro » (`prod_UvC1d2nyDgMmwF`) : `unit_amount: 2900`, mensuel.
Les 29 € affichés correspondent bien à ce qui serait débité.

Une seule divergence, et elle est réelle : **`tax_behavior: unspecified`**. Ce
n'est donc pas « taxes incluses » comme l'affirmait ce document — la base de
taxation n'a simplement **jamais été réglée**. `verifierOffreStripe()` refuse
cette valeur explicitement : ce n'est pas « probablement bon », c'est une
ambiguïté, et c'est l'ambiguïté qui coûte la recette.

> #### ⚠️ Ce compte Stripe est PARTAGÉ avec d'autres projets
>
> On y trouve aussi « KazaLoc - Pro » (**19,90 €/mois**) et « KazaLoc - Bailleur ».
> Lister les tarifs du compte sans filtrer par produit fait donc lire le prix
> d'un **autre produit** — et les deux montants sont plausibles, donc l'erreur
> est muette. Elle a été commise une fois pendant cette session : `PRO_PRICE_EUR`
> a été « réconcilié » à 19,90 € avant que la vérification du produit ne rétablisse
> 29 €. Toujours passer par `STRIPE_PRICE_ID`, jamais par la liste des tarifs.

> #### 🔴 Aucun produit 1minpro n'existe en mode LIVE
>
> « 1minpro Pro » n'existe qu'en **mode test**. Les seuls produits live du compte
> sont ceux de KazaLoc. **Aucun paiement réel ne peut donc être encaissé
> aujourd'hui**, quel que soit le réglage de `tax_behavior`.
>
> Ouvrir les ventes demande, dans cet ordre : créer le produit et le tarif en
> **live** (29 €/mois, `tax_behavior: exclusive`), activer Stripe Tax, puis
> pointer `STRIPE_PRICE_ID` et les clés live sur Vercel.
>
> **Procédure complète, étape par étape et vérifiable :
> [`OUVRIR-LES-VENTES.md`](OUVRIR-LES-VENTES.md).** Chaque étape se prouve par
> `npm run verify:stripe` — sept contrôles, dont le **nom du produit**, qui est
> le garde-fou contre le compte partagé.
>
> La CLI ne peut pas le faire à ta place : sa clé live est restreinte en
> **lecture seule** (`rk_live_…` sans `product_write`). C'est une bonne posture,
> pas un obstacle — elle empêche un outil automatique d'écrire sur la
> facturation par accident.

<details>
<summary>Le raisonnement d'origine, pour mémoire — sa prémisse « taxes incluses » était fausse</summary>


Le prix **affiché** (landing + page abonnement) annonce **29 € HT**
(`src/lib/billing/plan.ts`, `PRO_PRICE_BASIS`). Le prix **Stripe** créé en test
est réglé **taxes incluses**.

En l'état, l'artisan serait débité de 29 € TTC (≈ 24,17 € HT) alors qu'on lui
annonce 29 € HT (≈ 34,80 € TTC) → **~17 % de recette en moins que le prix
affiché**. Deux issues cohérentes :

- **soit** régler le prix Stripe en **HT + TVA automatique** ;
- **soit** passer `PRO_PRICE_BASIS` à `"TTC"` dans `plan.ts` (l'affichage suit
  partout, landing comprise).

</details>

> **Cet écart ne peut plus passer inaperçu.** `createCheckoutSession()` lit
> désormais le tarif réel (`prices.retrieve`) et le confronte à l'offre affichée
> — montant, devise, périodicité, base de taxation — **avant** d'ouvrir un
> paiement. En cas d'écart : aucune session créée, le détail exact part dans les
> journaux et Sentry, et l'artisan voit le message neutre habituel.
>
> Conséquence pratique : **le premier essai de paiement échouera** tant que les
> deux ne concordent pas. C'est voulu. Refuser une vente coûte moins cher que
> débiter le mauvais montant pendant des mois — et le journal nomme exactement
> quoi changer. `src/lib/billing/offre-stripe.ts`, 19 tests.

---

## 2. 🟠 Envoyer les devis par email — Resend

Sans `RESEND_API_KEY`, le lien de partage est bien créé (l'artisan peut le
copier), mais **aucun email n'part** : ni le devis au client, ni la
notification d'acceptation à l'artisan, ni les relances automatiques.

1. Finir la vérification du domaine **`send.1minpro.com`** dans Resend
   (compte `tom.bax974`). Le DNS de `1minpro.com` est géré par **Vercel**, donc
   l'option « Auto configure » de Resend écrit les enregistrements toute seule
   après autorisation.
2. Resend → **API keys** → créer une clé (permission *Sending access*).
3. Vercel → variables :
   - `RESEND_API_KEY` = la clé
   - `RESEND_FROM` = `1minpro <devis@send.1minpro.com>`
4. Redéployer.

---

## 3. 🟠 Mentions légales — `LEGAL_ADDRESS`

`src/lib/legal.ts` applique un défaut (`97460 Saint-Paul, La Réunion, France`).
Poser `LEGAL_ADDRESS` dans Vercel avec l'**adresse professionnelle complète**
(obligation d'affichage, art. 6-III LCEN).

À compléter aussi **dans l'app** (`/app/profil`), car ces champs conditionnent
les PDF : **SIRET** (bloquant — sans lui, aucun PDF n'est généré), raison
sociale, adresse, **assurance décennale**, **médiateur de la consommation**.
Les mentions manquantes sont journalisées à chaque génération de PDF.

---

## 3 bis. 🟠 `CRON_SECRET` — obligatoire pour les relances

Déjà posé en production. **À ne pas retirer** : sans lui, la tâche planifiée
`/api/cron/relances` **refuse de s'exécuter** (503) et plus aucune relance
automatique ne part.

C'est volontaire — cet endpoint envoie des emails aux clients de l'artisan. Le
skip-gracieux appliqué aux services optionnels **ne s'applique pas** à un
endpoint sortant : sans secret, l'URL serait publiquement déclenchable
(envoi en masse par un tiers, réputation du domaine d'envoi dégradée).

---

## 3 ter. 🟠 La boîte de contact doit être relevée

`LEGAL_IDENTITY.email` (`src/lib/legal.ts`) vaut **`devis@1minpro.com`**. Cette
adresse est affichée dans les mentions légales, les CGU, la politique de
confidentialité, **et** derrière le lien « Besoin d'aide » de l'application.

Deux points à vérifier avant d'ouvrir les ventes :

1. **Est-ce une vraie boîte relevée ?** Les mentions légales imposent un contact
   qui fonctionne (art. 6-III LCEN), et l'offre Pro promet un « support
   prioritaire ». Si `devis@` n'est qu'une identité d'envoi, les demandes des
   artisans tombent dans le vide.
2. **Cohérence avec le domaine d'envoi.** Les emails transactionnels partiront
   de `send.1minpro.com` (cf. §2). Prévoir une adresse de contact distincte et
   relevée — par exemple `contact@1minpro.com` — et l'utiliser dans
   `LEGAL_IDENTITY.email` si `devis@` n'est pas surveillée.

---

## 4. 🟢 Mesure d'audience — Vercel Analytics

Vercel → projet `1minpro` → onglet **Analytics** → *Enable* (gratuit à ce
volume). Sans activation, le composant est inerte : aucune donnée, aucun crash.

Le suivi est **sans cookie** → aucun bandeau de consentement requis. Les
conversions déjà instrumentées : `signup_completed`, `prestations_imported`,
`devis_generated`, `devis_sent`, `devis_accepted`, `checkout_started`.

---

## 5. 🟢 Budget IA de la démo publique

`/demo` est **public** et appelle Anthropic (vision incluse). Deux garde-fous
sont en place :

1. **Compteur cookie** — 3 devis par visiteur (usage normal) ;
2. **Quota par IP** — 12 générations IA / heure / IP, en mémoire du processus.
   Au-delà, le visiteur reçoit le **repli déterministe** : il obtient toujours
   un devis, mais sans appel IA facturé.

> ⚠️ **Portée du quota IP** : il est *par instance serverless*. Sous forte
> charge, plusieurs instances coexistent et la limite effective est un multiple
> de 12/h. C'est une **défense en profondeur** contre l'abus opportuniste
> (cookies effacés, navigation privée, script simple), **pas** un rate-limiter
> distribué. Si la démo est un jour massivement exposée (campagne, presse),
> recréer une base Upstash et brancher un vrai rate-limit partagé (cf. §6).

---

## 7. 🟢 Migration 007 — numérotation atomique des devis

**Optionnelle et sans risque.** Le code fonctionne avec ou sans elle ; l'appliquer
ferme la dernière course connue sur les numéros de devis.

Copier `supabase/migrations/007_devis_numerotation.sql` dans le **SQL Editor** du
dashboard Supabase et exécuter. Le script est **idempotent** : le relancer ne
change rien.

Ce qu'il fait, dans cet ordre — et c'est l'ordre qui le rend sûr :

1. **Renumérote les doublons éventuels.** S'il existe déjà deux devis portant le
   même numéro, celui **déjà envoyé au client** garde le sien (sa référence
   circule), l'autre reçoit un numéro libre.
2. **Amorce le compteur** sur le plus grand numéro réellement utilisé, par
   artisan et par année — la numérotation continue, elle ne repart pas à 1.
3. **Crée l'index unique**, ce qui ne peut plus échouer puisque l'étape 1 a
   nettoyé le terrain.
4. **Installe `next_devis_numero()`**, atomique et bornée à l'artisan
   authentifié, exactement comme `next_facture_numero()` de la 005.

> C'est cette étape 1 qui a longtemps fait reporter ce chantier : un index unique
> posé sur des doublons préexistants échoue, et l'état de la base ne se devine
> pas depuis le code. Le script règle le problème lui-même plutôt que de te
> demander de vérifier avant.

Après application, le comportement change sur un point visible : la numérotation
**repart de 001 à chaque nouvelle année** (`DEV-2027-001`), au lieu de continuer
le compte de tous les devis. C'est la convention attendue, et celle des factures.

---

## 6. 🟢 Rate-limiting (optionnel)

Les variables `UPSTASH_*` ont été retirées (base supprimée). Le code dégrade
proprement : **aucun rate-limit anti-rafale**, mais le **quota freemium mensuel**
(3 devis/mois, en base) plafonne toujours l'abus. À recréer seulement si le
volume le justifie.

---

## Ce qui est déjà fait côté code

- Prix visible **avant** le paiement, source unique (`lib/billing/plan.ts`)
- Garde-fous comptables : **pas de double facturation**, acomptes plafonnés à 100 %
- Webhooks Stripe **hors séquence ignorés** (un abonnement résilié ne se réactive pas)
- Quota mensuel : **une seule borne** partagée entre l'affichage et le blocage
- Aperçu de partage (OG/Twitter) sur **toutes** les pages, `/demo` au sitemap
- Pages **404 / erreur** de marque, en français, avec issue de secours
- Aucun jargon technique visible par l'artisan
- Auth vérifiée de bout en bout ; PDF conforme (gating SIRET)
- **Devis lisible et corrigeable au téléphone** (relecture, consultation, démo)
- **Une panne de base n'affiche plus « aucune donnée »** — état distinct, rien n'est perdu
- **Chiffres du dashboard exacts** au-delà de 1000 lignes (pagination + fenêtre explicite)
- **Numéro de devis jamais inventé** : un compteur illisible fait renoncer, pas deviner
- **Un artisan installé n'est jamais renvoyé à la mise en route** sur une coupure
- **La zone tapable épouse la ligne visible** dans les FAQ (landing et démo)
- **Un devis généré survit à un onglet déchargé** — l'appel client en plein chantier
- **Jamais de devis chiffré sur des prix génériques** sans que ce soit assumé
- **« Introuvable » est réservé à ce qui est absent**, y compris pour le client
- **Un écran lent montre qu'il charge** au lieu de paraître planté
- **Le chatbot n'affirme plus « modification appliquée »** sans l'avoir écrite
- **La réponse du client ne s'écrase plus** (écriture conditionnée au statut)
- **Un paiement encaissé active l'abonnement**, même si le rattachement a raté
- **Un artisan déjà abonné ne peut plus ouvrir un second paiement**
- **Aucun message d'API brut** à l'écran, y compris à l'enregistrement du profil
- **Une session expirée mène à l'écran de connexion**, plus à une page d'erreur
- **L'import de grille dit ce qu'il n'a pas retenu** (lignes coupées, lignes sans prix)
- **La recherche au catalogue du chat aboutit** — accents, pluriels et requêtes
  multi-mots compris, et le nombre total de correspondances est annoncé au modèle
- **Un profil illisible ne chiffre plus** à la place de l'artisan (marge, taux
  horaire, métier, statut d'abonnement)
- **La facturation ne peut plus facturer deux fois** même quand la lecture échoue
- **Un avoir qui n'annule rien le dit**, au lieu d'afficher « avoir créé »
- **Un paiement Stripe non appliqué est rejoué**, jamais acquitté en silence
- **Le devis partagé n'arrive jamais anonyme** chez le client de l'artisan
- **Les relances sont équitables et bornées** — plus vieux devis d'abord, reliquat annoncé
- **L'échec d'un appel IA vient du code**, jamais d'une coupure de la plateforme

### Un fil rouge : une erreur n'est jamais un zéro

La moitié des correctifs ci-dessus ferment la même faille de raisonnement. Avec
l'API Supabase, `const { data } = await ...` met `data` à `null` **aussi bien**
quand il n'y a rien à lire que quand la lecture a échoué ; idem pour `count`.
Chaque `?? 0` ou `!data?.length` posé dessus transforme une panne passagère en
affirmation fausse : « aucun devis », « catalogue vide », « compte neuf »,
« crée ton premier devis », « ce devis n'existe plus ».

Deux cas méritent d'être retenus, parce qu'ils ne se voyaient pas :

- un **catalogue illisible** devenait un catalogue vide, donc le prompt
  « prix de marché » — l'artisan recevait un devis chiffré sur des tarifs qui ne
  sont pas les siens, impossible à distinguer d'un devis calibré ;
- `.single()` renvoie une **erreur quand il n'y a aucune ligne** : « lien
  inconnu » et « base injoignable » arrivaient sous la même forme, et le client
  de l'artisan lisait « ce devis n'existe plus ». Utiliser `maybeSingle()` pour
  toute lecture qui décide d'une existence.

Le même piège existe **du côté des écritures**, et il est plus sournois :
mettre à jour **zéro ligne n'est pas une erreur** pour Postgres. Un `update`
dont l'erreur est nulle peut donc n'avoir rien fait — c'est ainsi que le chat
annonçait « modification appliquée » sans avoir écrit, que le profil se disait
enregistré sans l'être, et qu'un paiement Stripe pouvait ne correspondre à
aucun artisan.

*Réflexe* : sur toute écriture qui compte, ajouter `.select(...)` et vérifier
qu'une ligne a bien été touchée. Et conditionner l'écriture à l'état attendu
(`.eq("statut", …)`) quand deux requêtes peuvent se croiser.

À garder comme réflexe côté lecture : **lire l'`error` avant d'interpréter
l'absence de données**. Les fonctions pures `listState()`, `readCounters()`,
`nextDevisSequence()`, `decideCatalogue()`, `decideProfil()`, `suiteWebhook()`,
`nextVersionNumber()` et `messageValidation()` encodent ces règles et sont
testées — s'appuyer dessus plutôt que de refaire le test à la main.

Trois cas trouvés plus tard méritent d'être ajoutés, parce qu'ils touchent
l'argent et qu'aucun n'était visible :

- le **profil** était lu dans la même requête groupée que le catalogue, sans
  que son erreur soit seulement déstructurée. Illisible, il donnait une marge
  générique, un taux horaire faux, un devis signé « L'artisan » — et un abonné
  **Pro rétrogradé à l'offre gratuite**, à qui on refuse son 4ᵉ devis du mois ;
- la lecture des **factures déjà émises** désarmait le garde-fou comptable en
  cas d'échec : un deuxième acompte passait, et un solde ne déduisait plus les
  acomptes encaissés. La ligne « pas de double facturation » ci-dessus n'était
  donc vraie que quand la base répondait ;
- le **webhook Stripe** concluait « aucun profil correspondant » sur une panne
  de lecture, **répondait 200**, et Stripe ne rejoue jamais un événement
  acquitté : l'artisan était débité sans que son abonnement s'active, sans
  rattrapage possible. Une panne se rejoue (5xx) ; un orphelin avéré s'acquitte.

### Des garde-fous qui lisent le code source

Certains de ces défauts **compilaient parfaitement** — aucun test unitaire ne
pouvait les attraper, et l'assertion `!` servait précisément à faire taire
l'avertissement qui les signalait. Quatre tests lisent donc les fichiers du
dépôt et échouent si le motif revient :

| Test | Ce qu'il interdit |
|---|---|
| `lib/supabase/require-user.test.ts` | `user!` ou `getUser()` à la main dans une page `(app)` |
| `lib/messages-artisan.test.ts` | Jargon, nom de fournisseur ou de variable d'environnement dans un message affiché |
| `lib/devis/pdf-routes.test.ts` | JSON d'erreur, absence de page brandée, `.single()` dans une route PDF |
| `lib/ai/config.test.ts` | Un délai IA (reprises comprises) plus long que le `maxDuration` du segment |

Chacun a été vérifié **en réintroduisant le défaut**, et celui sur le jargon a
trouvé cinq cas qu'une relecture attentive avait manqués.

---

## Limites connues — assumées, pas oubliées

Ces points sont **identifiés et bornés**. Aucun ne bloque l'ouverture des ventes ;
ils sont écrits ici pour qu'on ne les redécouvre pas dans six mois en croyant à
une régression.

### ~~Numérotation des devis — course résiduelle~~ → réglée

La course est fermée : `supabase/migrations/007_devis_numerotation.sql` reproduit
pour les devis ce que la 005 fait pour les factures — compteur atomique
`next_devis_numero()` et index unique `(artisan_id, numero)`.

**À appliquer quand tu veux** (SQL Editor du dashboard Supabase, cf. §7). Tant
qu'elle ne l'est pas, le code retombe automatiquement sur le comptage applicatif
et continue de fonctionner : rien ne casse, rien ne bloque.

### Plafond de 1000 lignes de l'API Supabase

L'API plafonne toute requête à 1000 lignes **sans le signaler**. Les chiffres du
dashboard sont traités (pagination pour les devis, fenêtre explicite sur les
observations de prix), et le **catalogue** l'est aussi désormais — c'était le
seul plafond qui touchait la promesse « TES prix ». Restent deux lectures
plafonnées :

~~Ces deux-là demandent une pagination d'interface — une fonctionnalité, pas un
correctif — et ne faussent aucun total affiché.~~ **C'était faux, et c'est
corrigé.**

Ces deux écrans affichaient `lignes.length` comme total. Le plafond étant
silencieux, un artisan à 1 240 devis lisait **« 1000 devis au total »** : pas
une liste tronquée qu'on remarque, un **chiffre faux** présenté comme un total.
Même famille que « une erreur n'est jamais un zéro » — plausible, et jamais
signalé.

Depuis :

| | avant | maintenant |
|---|---|---|
| le total affiché | `lignes.length`, plafonné à 1000 | `count: "exact"` calculé par Postgres — le plafond ne le touche pas |
| la fenêtre de lignes | subie, silencieuse | **demandée** (`.range`), même taille qu'avant — aucune ligne retirée à personne |
| une troncature | invisible | **annoncée** : « 1 240 devis au total · les 1 000 plus récents sont listés ci-dessous » |
| l'ordre | `created_at` seul | `created_at, id` — ordre total, deux tranches ne peuvent plus se recouvrir |

`src/lib/liste-totaux.ts` encode la règle, `src/lib/listes-plafond.test.ts`
interdit le retour du motif sur **toutes** les pages `(app)` — vérifié en
réintroduisant le défaut.

~~Reste ouverte : une pagination d'interface pour atteindre les devis au-delà du
millier — `verify:ui` ne mesure pas encore `/app/**`.~~ **Fait, et mesuré.**

Un socle Supabase local (Docker) permet désormais d'ouvrir une **vraie session**
dans un vrai Chrome : les neuf écrans `/app/**` sont mesurés à 375 et 390 px,
accessibilité comprise, et la **seconde page** de la liste des devis l'est aussi,
sur un jeu d'essai de **1 262 devis** — le seul régime où le défaut se voyait.

La navigation entre pages tient en deux liens (`?page=2`), donc partageable et
résistante à un rechargement. Elle **n'apparaît qu'au-delà de mille lignes** :
rien ne change pour un artisan qui a moins de devis que ça. Réduire la taille de
page allégerait les listes sur téléphone — c'est un arbitrage de produit, il
tient en une constante (`TAILLE_PAGE`, `src/lib/pagination.ts`).

Voir **`docs/SOCLE-LOCAL.md`**.

*Pour toute nouvelle lecture de liste* : `fetchAllRows()`
(`lib/supabase/paginate.ts`) est écrit et testé, avec un ordre total explicite
(sans `ORDER BY`, PostgREST trie par `ctid` et deux tranches peuvent se
recouvrir).

---

## Poids envoyé au navigateur — où on en est

Mesuré à chaque build (`npm run build` affiche le tableau des routes). État
actuel, en kilo-octets compressés :

| | First Load JS |
|---|---|
| partagé par toutes les routes | **104** — React + runtime Next, incompressible |
| `/` (landing), `/app`, listes | **113** |
| `/demo` | **145** |
| `/devis/[token]` (page client) | **154** |
| `/login`, `/signup` | **205** |

Le budget visé pour une page d'acquisition est **150 ko** : la landing et la
démo y sont. Le surplus de `/login` et `/signup` est le client
d'authentification Supabase — nécessaire là, et seulement là.

> **Le piège à connaître** : un `import * as X` statique fait entrer une
> bibliothèque dans le bundle **même si son initialisation est conditionnée**.
> C'est ce qui envoyait 127 ko de Sentry à chaque visiteur, DSN configuré ou
> non. Pour tout SDK optionnel, préférer `await import(...)` sous condition.

**Ce gain est désormais protégé.** `npm run verify:ui` mesure les octets
RÉELLEMENT transférés à l'ouverture — pas la somme théorique du build — et
échoue au-delà du budget, en nommant les fichiers les plus lourds :

| page | mesuré | budget |
|---|---|---|
| `/` landing | 193 ko | 225 |
| `/demo` | 192 ko | 225 |
| `/login` | 247 ko | 285 |

La marge est d'environ 15 % : assez pour ne pas crier à chaque ajout légitime,
assez serrée pour qu'une bibliothèque entière qui rentre dans le bundle fasse
échouer la vérification. Un dépassement n'est pas forcément une faute — c'est
une décision à prendre en connaissance de cause, et à inscrire dans
`scripts/verify-ui/audit-poids.mjs` si elle est assumée.

---

## Accessibilité — où on en est

### 🟠 Deux couleurs corrigées sur les écrans authentifiés (à valider par toi)

Les écrans `/app/**` n'avaient jamais été audités — ils sont derrière une
session. Le premier audit a trouvé **un vrai défaut de contraste**, et il était
partout :

| | avant | après | seuil AA |
|---|---|---|---|
| texte secondaire sur carte (`--muted-foreground` sur `--brand-graphite`) | **4,32:1** | `#98a7bb` → **4,52:1** | 4,5:1 |
| orange en petit texte sur fond sombre (`--brand-signal`) | **3,06:1** | `--brand-signal-texte` `#ef9257` → **6,15:1** | 4,5:1 |
| libellé actif de la **barre de navigation mobile** (hex écrit en dur) | **3,05:1** | jeton `--brand-signal-texte` → **6,15:1** | 4,5:1 |
| pastille d'abonnement (`--brand-action-bright` sur sa propre teinte à 10 %) | **3,98:1** | `--brand-action-bright-texte` `#9db9ba` → **4,51:1** | 4,5:1 |

Le premier touchait **1 005 éléments sur la seule page `/app/devis`** : c'est la
couleur de toutes les listes. Il est éclairci de 4 % — écart imperceptible.

Le troisième était sur **chaque écran** de l'app : le libellé de l'onglet actif
de la barre du bas, écrit avec un hex en dur (`text-[#b9562f]`) et donc invisible
à toute recherche par jeton. Le trait de soulignement garde le signal de marque ;
seul le texte prend la variante lisible.

Le second est **additif** : `--brand-signal` reste inchangé pour les aplats,
bordures et fonds (où aucun seuil ne s'applique), et un nouveau jeton sert
uniquement au **petit texte sur fond sombre**. La landing n'est pas touchée :
elle a son propre jeu de jetons clairs.

Une convention en sort, et elle vaut pour la suite : **un jeton suffixé
`-texte` est la variante lisible en petit corps sur fond sombre.** Le jeton
d'origine reste celui des aplats, bordures et fonds, où aucun seuil de contraste
ne s'applique.

> **C'est le seul changement de cette session qui se voit à l'œil.** Les deux
> variantes sont plus claires que leurs jetons d'origine. Si les nuances ne te
> conviennent pas, elles tiennent en deux lignes (`src/app/brand.css`) — mais
> toute valeur retenue doit rester au-dessus de 4,5:1 sur les fonds concernés,
> sinon `npm run verify:ui:app` la refusera.



Audit `axe-core` (WCAG 2.0/2.1/2.2, niveaux A et AA) des 7 pages publiques, à
375 px : **zéro violation réelle**.

Restent 6 signalements de contraste sur les **gros chiffres fantômes** à 15 %
d'opacité. C'est de la décoration pure — ils répètent le « PHASE 01 » affiché
juste à côté — et **WCAG 1.4.3 exempte explicitement le texte décoratif**. Ne
pas les relever : ça casserait l'intention graphique pour satisfaire un outil
qui ne peut pas deviner l'intention. Ils portent `aria-hidden`, ce qui règle le
vrai défaut (le numéro était annoncé deux fois par les lecteurs d'écran), et
c'est cet attribut qui sert de règle d'exemption à la suite de vérification.

---

## `npm run verify:ui` — ce que les tests unitaires ne peuvent pas voir

```bash
npm run verify:ui
```

Démarre son propre serveur sur un port dédié, pilote un **vrai Chrome**, mesure,
rend un verdict, sort en `1` au moindre défaut. Six contrôles :

| | ce qui fait échouer |
|---|---|
| **Mise en page** — 9 pages × 375 et 390 px | scroll horizontal ; élément hors écran sans conteneur défilable ; contenu rogné sans recours ; cible tactile sous 24 px **qui ne bénéficie pas** de l'exception d'espacement de WCAG 2.5.8 |
| **Accessibilité** — axe-core, A + AA | toute violation, sauf le contraste sur un élément `aria-hidden` (décoratif) |
| **Pages d'échec des routes PDF** — contenu | un corps JSON au lieu d'une page, un titre absent, aucune suite proposée à l'artisan — ou un lien vers l'espace pro proposé à son client |
| **En-têtes de sécurité** — landing, devis partagé, connexion | un en-tête absent ou affaibli, mesuré sur la réponse HTTP réelle |
| **Poids téléchargé** — landing, démo, connexion | un dépassement du budget d'octets réellement transférés (JS + CSS, compression comprise) |
| **Parcours `/demo`** de bout en bout | une étape qui casse, un débordement en cours de route, un devis rogné, une erreur console |

Les deux pages ajoutées aux sept publiques sont les **écrans d'échec des routes
PDF**, atteignables sans session ni jeton valide : ce sont de vraies pages,
affichées en plein écran, et **autonomes** — elles n'héritent d'aucune remise à
zéro du site, ce qui avait déjà produit un débordement de 10 px à 375 px.

Le contrôle de contenu existe parce que les deux premiers sont aveugles ici : un
corps `{"error":"Non authentifié"}` ne déborde pas, n'a aucun contraste
insuffisant et aucune cible tactile. **La régression qu'on veut empêcher est
exactement celle qu'ils ne peuvent pas voir.**

Aucun test unitaire ne voit ces défauts : un tableau peut être rogné, un bouton
hors écran, un contraste illisible, sans qu'une seule assertion bouge. **Tous**
les défauts d'interface corrigés dans ce dépôt ont été trouvés en mesurant, pas
en lisant du code.

La suite **mesure la sortie de production** (`next build` + `next start`), pas le
serveur de développement : c'est ce que l'artisan reçoit, et il n'y a ni
rechargement à chaud ni recompilation pour fausser une mesure en cours.

### Elle refuse de mesurer quoi que ce soit dont elle n'est pas sûre

Une suite de vérification qui se trompe en silence est pire que pas de suite.
Trois contrôles la protègent d'elle-même, chacun ajouté après un faux
diagnostic bien réel :

| Contrôle | Ce qu'il empêche |
|---|---|
| build isolé dans `.next-verify` (`NEXT_DIST_DIR`) | partager `.next` avec un `npm run dev` ou un `npm run build` — le perdant sert des pages **sans CSS**, et tout est mesuré faux |
| `BUILD_ID` présent après le build | croire l'isolation active alors qu'elle n'a pas pris |
| la feuille de style servie existe dans `.next-verify` | mesurer **un autre serveur** resté sur le port (des dizaines de faux défauts) |
| **la classe `hidden` calcule bien `display: none`** sur chaque page mesurée | mesurer une page dont **le CSS n'agit pas** : les éléments masqués redeviennent visibles et s'effondrent à 1×1 px, et l'audit rapporte des cibles tactiles minuscules qui n'existent pas |
| **l'environnement est cohérent** avant de démarrer | mélanger une vraie URL Supabase et une clé `service_role` absente : les routes PDF répondent alors `500` avec un corps **vide**, et la mesure décrit un défaut du produit qui n'existe pas |

Le port est vérifié libre avant démarrage, et l'arbre de processus est tué à la
fin — sur Windows, `proc.kill()` ne tue que `cmd.exe` et laisse le serveur
squatter le port pour l'exécution suivante.

Les deux derniers contrôles ont été ajoutés après avoir été trompé pour de
vrai, chacun une fois : un serveur d'un essai précédent avait survécu à son
arrêt et servait un build périmé — sans CSS, six « cibles de 1×1 px » sont
apparues sur `/app/prestations`, et elles n'existaient pas.

**Trois exemptions**, toutes affichées et jamais silencieuses : le contraste
sur `aria-hidden` (décoratif, WCAG 1.4.3) les 404 sur `/_vercel/*` (fournis
par la plateforme au déploiement, absents en local), et les **champs
d'intégration de formulaire**.

Ce dernier mérite son explication. Les bibliothèques de composants doublent
chaque interrupteur, case ou liste d'un `<input>` natif de **1×1 px**
(`clip-path: inset(50%)`), pour que la valeur parte avec le formulaire. Il porte
`aria-hidden="true"` **et** `tabindex="-1"` : retiré de l'arbre d'accessibilité
**et** du parcours clavier. Personne ne peut le viser — la vraie cible est le
contrôle visible juste à côté.

Sans cette exemption, `/app/prestations` rapportait six « cibles de 1×1 px »
parfaitement conformes. Une suite qui crie au loup sur du non-défaut finit par
être ignorée le jour où elle a raison.

---

## `npm run verify:deploy` — la production sert-elle bien `master` ?

```bash
npm run verify:deploy          # attend jusqu'à 5 min que le déploiement aboutisse
npm run verify:deploy -- --vite   # une seule vérification, sans attendre
```

À lancer **après un merge**. Le contrôle compare le SHA servi en production au
HEAD de `master` et lit l'état du déploiement (`success`, `failure`, en cours).

Il existe parce qu'un merge peut ne déclencher **aucun déploiement** sans
produire la moindre erreur. Le 2 août 2026, une PR a été mergée, la branche
supprimée, `master` mis à jour — et le correctif n'est jamais arrivé en
production. Aucun build rouge, aucune alerte : **le seul signe était une
absence**, et personne ne regarde une absence.

Deux pièges que la logique évite, tous deux vérifiés par des tests :

- une **préversion** du bon commit ne compte pas pour un déploiement de
  production — c'est précisément ce qui rendait la panne crédible ;
- la comparaison porte sur le **SHA complet** : deux commits peuvent partager
  leurs sept premiers caractères, et se tromper là ferait passer une production
  périmée pour à jour.

En cas d'échec, le script affiche le geste : relancer depuis Vercel, ou pousser
un commit sur `master`. Le chemin d'échec a été vérifié sur le commit réel qui
n'avait pas été déployé (`--ref 7b0eaab`).

---

## Vérifier le rendu mobile — la méthode qui marche

Le rendu mobile est **réellement mesuré**, pas supposé : Chrome piloté en
`isMobile` + `hasTouch`, viewports 375 px (iPhone SE, le pire cas courant) et
390 px, avec détection des débordements horizontaux, des contenus rognés et des
cibles tactiles sous 44 px.

Trois pièges rencontrés, à ne pas refaire :

1. **`next build` pendant que `next dev` tourne** écrase `.next` : le serveur de
   dev se met alors à servir des pages **sans CSS**. Les mesures prises dans cet
   état inventent des défauts qui n'existent pas (des boutons de 52 px mesurés à
   24 px). *Toujours arrêter le serveur de dev avant de builder.*
2. **Les blocs animés au scroll** (`Reveal`) n'ont leur taille finale qu'une fois
   croisés par l'IntersectionObserver. Sans balayage de la page avant mesure,
   l'audit passe à côté de sections entières.
3. **Une page de test sans `<meta name="viewport">`** est rendue par Chrome dans
   un layout viewport de 980 px : l'émulation mobile ne veut alors plus rien dire.

Les écrans authentifiés (`/app/**`) ne sont pas atteignables sans session : leur
mise en page est vérifiée en chargeant le **markup exact** avec le **CSS compilé
du build**, et protégée par des tests de garde sur la source.
