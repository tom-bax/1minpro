# 📍 ÉTAT — où en est le produit, maintenant

> **Ce fichier est REMPLACÉ à chaque fin de session**, pas complété.
> Le savoir tacite s'empile dans [`PASSATION.md`](PASSATION.md) ; la loi vit
> dans [`../CLAUDE.md`](../CLAUDE.md). Ici, uniquement l'état — et **mesuré**,
> jamais recopié de la session d'avant.

**Dernière mesure : 2026-09-10** · `master` = `f18172f`

---

## Le produit

**En ligne et utilisable.** La base de production est réveillée (elle était en
pause, pas supprimée) et son schéma est à jour : 11/11 tables, `tva_intra`
présente, déclencheur de création de profil présent.

```
deploy = 0    la prod sert bien le SHA de master
prod   = 0    base debout · 9 tables sensibles, aucune lisible
```

## Les portes, au vert

```
statique = 0
suite    = 0    88 fichiers, 803 assertions
rls      = 0    11/11 tables protégées
ui       = 0    socle local, pages publiques ET écrans authentifiés
```

## Ce qui bloque, et chez qui

| # | Quoi | Chez qui |
|---|---|---|
| 1 | La base est sur un **plan gratuit** : elle se rendormira après une semaine sans trafic | Tom — passer en Pro, ou la réveiller à la main |
| 2 | `ANTHROPIC_API_KEY` dans `.env.local` pour lancer `npm run verify:ui:ia` (~4 c le passage) | Tom |
| 3 | `STRIPE_PRICE_ID` absent → `verify:stripe` échoue, pas d'abonnement | Tom |
| 4 | Clé Resend → envoi du devis et notification « ton client a accepté » | Tom |
| 5 | Facturation GitHub Actions → la CI ne démarre plus depuis le 2026-07-28 | Tom |

## Ce qui n'est pas prouvé

- **Le produit n'a jamais été parcouru de bout en bout en production** avec le
  schéma complet. C'est le geste qui manque : créer un compte, poser un prix,
  générer un devis, le signer, facturer, **ouvrir le PDF**.
- **Le chiffrage IA** (`/app/devis/nouveau`) n'est pas exercé automatiquement —
  le parcours existe (`npm run verify:ui:ia`) mais demande une clé et coûte.
- **Le poids des pages publiques** reste au-dessus du budget en octets (landing
  376 ko pour 225), mais ce n'est plus ce qui fait attendre : depuis #155, Sentry
  arrive APRÈS le chargement — son coût sur le jalon `load` est passé de +2,48 s
  à +0,15 s en production. Les octets restent, l'attente non.

## Par quoi reprendre

1. **L'essai de bout en bout en production** — le seul geste que le socle local
   ne peut pas prouver.
2. ~~Trancher le poids de la landing~~ — **réglé** par #155 sans rien perdre.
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

NON couvert : le chiffrage IA lui-même (/app/devis/nouveau) — clé + budget.
```

Les parcours qui écrivent **nettoient derrière eux** (prestation, compte) ou
disent honnêtement qu'ils ont déjà été consommés (devis signé, devis facturé) :
la suite se rejoue sans rougir et sans salir le socle.
