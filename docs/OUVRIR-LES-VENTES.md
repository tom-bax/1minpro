# Ouvrir les ventes — la procédure, et comment prouver chaque étape

> **État au 2026-08-24 : 1minpro ne peut encaisser aucun paiement réel.**
> Il n'existe **aucun produit 1minpro en mode live** sur le compte Stripe.
> « 1minpro Pro » n'existe qu'en mode test. Rien ne le disait nulle part — ni le
> code, ni la documentation — jusqu'à ce que le compte soit interrogé.

Chaque étape ci-dessous se **vérifie**. Aucune ne demande de faire confiance à
sa mémoire : la commande rend un verdict.

---

## ⚠️ À lire avant tout : ce compte Stripe est partagé

Il héberge plusieurs projets. On y trouve, côte à côte :

| produit | tarif mensuel |
|---|---|
| **1minpro Pro** | **29,00 €** |
| KazaLoc - Pro | 19,90 € |
| KazaLoc - Bailleur | — |

Lister les tarifs sans regarder leur **produit** fait donc lire le prix de
quelqu'un d'autre. Les deux montants sont plausibles pour un abonnement SaaS :
l'erreur ne se signale pas.

**Elle a été commise le 2026-08-24** — `PRO_PRICE_EUR` a été « réconcilié » de
29 € à 19,90 € sur la foi d'un `stripe prices list`, avant qu'un contrôle du
produit ne rétablisse 29 €. `scripts/verify-stripe.mjs` contrôle désormais le
nom du produit en premier, précisément pour ça.

> **Règle** : lire le tarif par `STRIPE_PRICE_ID`, jamais par la liste.

---

## Ce qui existe déjà, et qui est juste

Le tarif de test est conforme sur tous les points sauf un :

```
price_1TvLdMIR0yAyIiowpRE63ra7
produit       prod_UvC1d2nyDgMmwF — « 1minpro Pro »
unit_amount   2900        → 29,00 €      ✓ correspond à PRO_PRICE_EUR
interval      month                       ✓
currency      eur                         ✓
tax_code      txcd_10103000 (SaaS)        ✓
tax_behavior  unspecified                 ✗ ← la seule divergence
livemode      false                       ✗ ← mode test
```

Vérifiable à tout moment :

```bash
STRIPE_PRICE_ID=price_1TvLdMIR0yAyIiowpRE63ra7 node scripts/verify-stripe.mjs
```

---

## La procédure

### 1. Créer le produit en mode **live**

Dashboard Stripe, **en mode live** (l'interrupteur en haut à droite) →
*Catalogue de produits* → *Ajouter un produit*.

- **Nom** : `1minpro Pro`
- **Catégorie fiscale** : *Software as a Service (SaaS)* — code `txcd_10103000`,
  le même que le produit de test. Elle détermine le taux de TVA appliqué.

> La CLI ne peut pas le faire : sa clé live est **restreinte en lecture seule**
> (`rk_live_…` sans `product_write`). C'est une bonne posture — elle empêche
> aussi un outil automatique d'écrire sur ta facturation par accident.

### 2. Créer le tarif

Sur ce produit → *Ajouter un tarif*.

- **Montant** : `29,00 €`
- **Périodicité** : mensuelle, récurrente
- **Devise** : EUR
- **Comportement fiscal** : **Hors taxes** (`exclusive`)

> ⚠️ **Le comportement fiscal ne se règle qu'UNE FOIS par tarif.** Une fois
> enregistré, il est immuable. Se tromper impose de créer un autre tarif — d'où
> l'intérêt de ne pas muter un tarif existant mais d'en créer un neuf.

Pourquoi *hors taxes* : l'offre est affichée **29 € HT** (`PRO_PRICE_BASIS`),
usage B2B standard, la cible étant des artisans professionnels. Un tarif
« taxes incluses » ferait encaisser 29 € TTC (≈ 24,17 € HT) pour un affichage à
29 € HT (≈ 34,80 € TTC) — **~17 % de recette en moins**, sans erreur ni alerte.

### 3. Activer Stripe Tax

*Paramètres → Impôts*. Sans lui, un tarif `exclusive` n'ajoute aucune TVA : le
client paierait 29 € tout court, et la mention « HT » deviendrait fausse.

Renseigner aussi l'adresse d'établissement et les immatriculations TVA.

### 4. Reporter la configuration sur Vercel

*Project Settings → Environment Variables*, environnement **Production** :

| variable | valeur |
|---|---|
| `STRIPE_SECRET_KEY` | la clé **live** (`sk_live_…`) |
| `STRIPE_PRICE_ID` | l'identifiant du tarif créé à l'étape 2 |
| `STRIPE_WEBHOOK_SECRET` | celui du webhook live (étape 5) |

### 5. Créer le webhook live

Vers `https://1minpro.com/api/stripe/webhook`, avec **exactement** les cinq
événements traités par le code (`api/stripe/webhook/route.ts`) :

```
checkout.session.completed
customer.subscription.created
customer.subscription.updated
customer.subscription.deleted
invoice.payment_failed
```

---

## Prouver que ça marche

```bash
# 1. le tarif live correspond-il à l'offre affichée ?
STRIPE_PRICE_ID=<le nouvel identifiant> node scripts/verify-stripe.mjs --live
```

Attendu : `tarif conforme a l'offre affichee`. Les sept contrôles portent sur le
produit (garde anti-compte-partagé), le montant, la devise, la périodicité, la
base de taxation, l'état actif et le mode.

```bash
# 2. paiement de bout en bout, en test d'abord
#    carte 4242 4242 4242 4242, date future, CVC quelconque
```

Tant qu'une divergence subsiste, `createCheckoutSession()` **refuse d'ouvrir le
paiement** et écrit le détail dans les journaux. C'est voulu : refuser une vente
coûte moins cher que débiter le mauvais montant pendant des mois.

---

## Si le prix doit changer

Dans cet ordre, jamais l'inverse :

1. créer le nouveau tarif dans Stripe (`tax_behavior: exclusive` dès la création) ;
2. mettre à jour `PRO_PRICE_EUR` dans `src/lib/billing/plan.ts` ;
3. pointer `STRIPE_PRICE_ID` sur le nouveau tarif ;
4. `node scripts/verify-stripe.mjs --live`.

`plan.ts` ne facture rien : il garantit seulement que le prix **affiché** est
cohérent partout. Le montant débité est toujours celui de Stripe.
