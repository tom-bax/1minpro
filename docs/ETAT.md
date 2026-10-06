# 📍 ÉTAT — où en est le produit, maintenant

> **Ce fichier est REMPLACÉ à chaque fin de session**, pas complété.
> Le savoir tacite s'empile dans [`PASSATION.md`](PASSATION.md) ; la loi vit
> dans [`../CLAUDE.md`](../CLAUDE.md). Ici, uniquement l'état — et **mesuré**,
> jamais recopié de la session d'avant.

**Dernière mesure : 2026-10-06** · `master` = `63f89d3`

---

## Le produit

**Les pages publiques marchent. Le produit, non.**

La base de production **s'est rendormie** — le plan gratuit endort un projet
après environ une semaine sans trafic, et 26 jours ont passé. Son nom d'hôte ne
résout plus.

```
deploy = 0    la prod sert bien le SHA de master
prod   = 1    ✗ base EN PAUSE — ni connexion, ni devis, ni catalogue
```

Ce qui tient debout sans base : la landing, `/demo` (chiffrage IA compris), les
pages légales, les pages d'échec. C'est-à-dire tout l'entonnoir d'acquisition —
et rien de ce qu'un artisan inscrit vient faire.

**Réveil : tableau de bord Supabase → Restore.** Tant que le plan reste gratuit,
ça se reproduira ; `verify:prod` le dit maintenant correctement (#159).

## Les portes, au vert

```
statique = 0
suite    = 0    88 fichiers, 805 assertions
rls      = 0    11/11 tables protégées
ui       = 0    socle local, pages publiques ET écrans authentifiés
ui:prod  = 0    ← NOUVEAU : la PRODUCTION mesurée dans un vrai navigateur
```

`npm run verify:ui:prod` est sans danger : tous les parcours qui écrivent sont
derrière `socleLocalConfigure()`, vrai uniquement pour `127.0.0.1:54621`.

## Ce qui bloque, et chez qui

| # | Quoi | Chez qui |
|---|---|---|
| 1 | **La base est EN PAUSE** — le produit est inutilisable tant qu'elle dort | **Tom — Restore, puis plan Pro pour que ça cesse** |
| 2 | `ANTHROPIC_API_KEY` dans `.env.local` pour lancer `npm run verify:ui:ia` (~4 c le passage) | Tom |
| 3 | `STRIPE_PRICE_ID` absent → `verify:stripe` échoue, pas d'abonnement | Tom |
| 4 | Clé Resend → envoi du devis et notification « ton client a accepté » | Tom |
| 5 | Facturation GitHub Actions → la CI ne démarre plus depuis le 2026-07-28 | Tom |

## Ce qui n'est pas prouvé

- **Le produit n'a jamais été parcouru de bout en bout en production** avec le
  schéma complet. Ce geste demande un compte — donc Tom — et il est de toute
  façon **impossible tant que la base dort**.
- **Le chiffrage IA du produit** (`/app/devis/nouveau`) n'est pas exercé
  automatiquement — le parcours existe (`npm run verify:ui:ia`) mais demande une
  clé et coûte. À ne pas confondre avec celui de `/demo`, qui **est** exercé
  contre la production à chaque `verify:ui:prod`, et qui passe.
- **Le poids en octets** reste au-dessus de l'ancien budget *total* (377 ko sur
  la landing). Ce n'est plus ce qui fait attendre : depuis #158, le budget juge
  les octets partis **avant `load`** — 167 ko pour 225 — et le total reste
  affiché pour ce qu'il coûte en données mobiles.

## Par quoi reprendre

1. **Réveiller la base**, puis `npm run verify:prod` pour le constater.
2. **L'essai de bout en bout en production** — le seul geste que le socle local
   ne peut pas prouver, et il demande un compte.
3. Le cron de relance n'est pas exercé ; sans clé Resend, un parcours ne
   prouverait presque rien.

## Ce que couvre la suite, de bout en bout

Chaque flèche est vérifiée **en base**, pas à l'écran :

```
un artisan s'inscrit           → compte créé ET ligne profiles (déclencheur SQL)
                               → email_pro pré-rempli, donc notifiable
        se connecte            → session réelle, à chaque exécution
        pose un prix           → écrit, repris à l'identique, actif  ← allume le wedge
le client ouvre un devis partagé → signe → sa décision est en base
                                        → la notification à l'artisan est TRACÉE
l'artisan facture le devis accepté     → FAC-…-0001 en base, montant repris
        corrige par un avoir           → FAC-…-0002, l'originale passe « annulée »
les trois PDF (devis, copie client, facture) sortent vraiment — octets vérifiés
et leurs mentions légales sont IMPRIMÉES, pas seulement calculées

NON couvert : le chiffrage IA du produit (/app/devis/nouveau) — clé + budget.
```

Les parcours qui écrivent **nettoient derrière eux** (prestation, compte) ou
disent honnêtement qu'ils ont déjà été consommés (devis signé, devis facturé) :
la suite se rejoue sans rougir et sans salir le socle.

## Ce que la production seule peut dire

Trois mois de vert local n'avaient pas vu que `/demo` cassait son hydratation
**dès le lendemain de chaque déploiement** : la date du devis vitrine était
figée au build dans le HTML servi et recalculée par le navigateur. En local, le
build et le navigateur tombent le même jour — le défaut **ne pouvait pas**
exister. Première exécution contre la production, trouvé en une passe (#157).

La leçon n'est pas « il manquait un test ». C'est qu'un socle local ne peut pas
produire certains états : l'âge d'un déploiement, deux fuseaux horaires, un
cache CDN froid. Pour ceux-là, il faut viser la production — et c'est désormais
une seule commande.
