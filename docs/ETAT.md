# 📍 ÉTAT — où en est le produit, maintenant

> **Ce fichier est REMPLACÉ à chaque fin de session**, pas complété.
> Le savoir tacite s'empile dans [`PASSATION.md`](PASSATION.md) ; la loi vit
> dans [`../CLAUDE.md`](../CLAUDE.md). Ici, uniquement l'état — et **mesuré**,
> jamais recopié de la session d'avant.

**Dernière mesure : 2026-11-30** · `master` = `6d8d954`

---

## Le produit

**La base de production est réveillée. Le produit répond.**

`npm run verify:prod` sort en 0 : l'hôte Supabase répond (401, donc joignable et
fermé), et les 9 tables sensibles restent illisibles de l'extérieur. L'entrée de
l'`ÉTAT` précédent — « base EN PAUSE, ni connexion, ni devis, ni catalogue » —
**n'est plus vraie** : elle datait du 2026-10-06 et personne ne l'avait remesurée
depuis 55 jours.

```
deploy = 0    la prod sert bien le SHA de master (6d8d954)
prod   = 0    base joignable, 9 tables sensibles étanches
```

Le plan gratuit endort un projet après environ une semaine sans trafic : ça peut
se reproduire. `verify:prod` le dira correctement (#159).

## Les portes, au vert

Codes de sortie relevés **sans pipe**, le 2026-11-30 :

```
lint      = 0    ← réparé cette session (#162)
statique  = 0    types + lint
suite     = 0    88 fichiers, 805 assertions, aucun fichier sauté
rls       = 0    11/11 tables protégées
build     = 0    compilé, 27/27 pages
ui        = 0    pages publiques SEULEMENT (pas de socle local ce jour)
deploy    = 0    prod à jour sur 6d8d954
prod      = 0    base joignable, étanchéité vérifiée
preflight = 0    secrets, lint, types, tests
```

**`npm run lint` sortait en 1 jusqu'à aujourd'hui** sur tout poste ayant lancé
`verify:ui` une fois : ESLint relisait `.next-verify`, le build isolé de
`verify:ui`. 26 074 diagnostics, tous dans du code généré. Et `verify:statique`
annonçait « ✓ lint » parce qu'elle lançait `npx next lint`, qui ne relit que
quelques répertoires. Détail et preuves : **#162**.

## Ce qui bloque, et chez qui

| # | Quoi | Chez qui | Mesuré ? |
|---|---|---|---|
| 1 | `STRIPE_PRICE_ID` absent (environnement **et** `.env.local`) → `verify:stripe` sort en 1, pas d'abonnement | **Tom** | oui, 2026-11-30 |
| 2 | **Previews Vercel bloquées** — « Deployment was blocked » sur chaque PR. La **production**, elle, se déploie bien | **Tom** (réglage/plan Vercel) | oui, 2026-11-30 |
| 3 | `ANTHROPIC_API_KEY` dans `.env.local` pour lancer `npm run verify:ui:ia` (~4 c le passage) | Tom | non remesuré |
| 4 | Clé Resend → envoi du devis et notification « ton client a accepté » | Tom | non remesuré |

**Deux blocages de l'ÉTAT précédent sont levés** : la base n'est plus en pause, et
la **facturation GitHub Actions ne bloque plus la CI** — runs verts le 2026-10-06,
le 2026-11-29 et le 2026-11-30.

## Ce qui n'est pas prouvé

- **Les écrans authentifiés (`/app/**`) n'ont pas été mesurés** cette session :
  pas de socle Supabase local lancé. `verify:ui` l'a **écrit** au lieu de les
  sauter en silence. Pour les couvrir : `npx supabase start`,
  `node scripts/db-local.mjs --reinitialiser`, `npm run verify:ui:app`.
- **Le produit n'a jamais été parcouru de bout en bout en production** avec le
  schéma complet. Ce geste demande un compte — donc Tom. Désormais possible, la
  base étant réveillée.
- **Le chiffrage IA du produit** (`/app/devis/nouveau`) n'est pas exercé
  automatiquement — le parcours existe (`npm run verify:ui:ia`) mais demande une
  clé et coûte. À ne pas confondre avec celui de `/demo`, qui **est** exercé.
- **`verify:ui:prod`** n'a pas été relancé cette session ; le dernier passage vert
  date du 2026-10-06.
- **Le build dépend de Google Fonts au moment du build.** `src/app/layout.tsx`
  télécharge Inter et Bricolage_Grotesque via `next/font/google`. Quand le runner
  n'y accède pas, le build casse — constaté le 2026-11-30 : même branche, run vert
  à 02:51, run rouge à 02:58, à deux commits de documentation près. Relancer avant
  de chercher dans le code. Correctif durable possible : auto-héberger les polices.
- **Le poids en octets** reste au-dessus de l'ancien budget *total* (377 ko sur la
  landing). Depuis #158, le budget juge les octets partis **avant `load`** —
  167 ko pour 225 — et le total reste affiché pour ce qu'il coûte en données
  mobiles. Non remesuré cette session.

## Par quoi reprendre

1. **L'essai de bout en bout en production** — le seul geste que le socle local
   ne peut pas prouver, et il demande un compte. La base est réveillée : c'est
   faisable maintenant, et c'est la mesure qui manque depuis le début.
2. **`STRIPE_PRICE_ID`** — sans lui, pas d'abonnement, donc pas de recette.
3. **Les previews Vercel** : savoir si c'est un réglage ou le plan. Sans elles,
   une PR ne se relit que sur parole.
4. Le cron de relance n'est pas exercé ; sans clé Resend, un parcours ne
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
**dès le lendemain de chaque déploiement** : la date du devis vitrine était figée
au build dans le HTML servi et recalculée par le navigateur. En local, le build et
le navigateur tombent le même jour — le défaut **ne pouvait pas** exister.
Première exécution contre la production, trouvé en une passe (#157).

La leçon n'est pas « il manquait un test ». C'est qu'un socle local ne peut pas
produire certains états : l'âge d'un déploiement, deux fuseaux horaires, un cache
CDN froid. Pour ceux-là, il faut viser la production — et c'est une seule commande.

**Corollaire mesuré le 2026-11-30 :** un fichier d'état ne vieillit pas mieux
qu'un test. Celui-ci affirmait pendant 55 jours que le produit était inutilisable
alors que la base répondait, et que la CI était en panne alors qu'elle était
verte. Une porte le dit en une seconde ; une page ne le dit jamais toute seule.
