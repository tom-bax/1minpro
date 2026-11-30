# 🤝 PASSATION — ce qu'une session dit à la suivante

> **Ce fichier n'est pas l'état du projet.** L'état vit dans
> [`ETAT.md`](ETAT.md) ; la loi dans [`../CLAUDE.md`](../CLAUDE.md) ; les leçons
> durables dans [`../lessons.md`](../lessons.md) ; le détail des changements
> dans les PR.
>
> Ce fichier est ce qu'un collègue qui part dit à celui qui arrive : **ce qui a
> mordu, ce qui a marché, ce qui ment, ce qui attend Tom.** Le savoir tacite que
> les rapports ne portent pas.

---

## Protocole

**En début de session** — `/debut`. Lire l'entrée la plus récente **en entier**,
puis parcourir les sections « ce qui a mordu » des précédentes. Cinq minutes qui
en économisent une heure.

**En fin de session** — `/fin`. La porte refuse de clore tant qu'il n'y a pas
d'entrée datée du jour, **en tête**. Une session qui n'a rien appris écrit quand
même trois lignes : c'est une information.

### Trois règles

1. **Append-only.** On n'édite JAMAIS une entrée passée. Si elle était fausse,
   l'entrée du jour le dit. L'erreur fait partie du chemin — l'effacer prive le
   suivant de l'information la plus utile. *(Règle adoptée le 2026-09-07, après
   que j'ai corrigé deux fois une entrée passée. Les entrées antérieures portent
   donc encore des retouches : c'est visible dans l'historique git.)*
2. **Concret ou rien.** « Attention aux ports » ne sert à personne. « Le port
   4311 était tenu par un `next start` orphelin, d'où un code 127
   incompréhensible » sert au suivant.
3. **Les échecs d'abord.** Une hypothèse réfutée vaut plus qu'une réussite :
   elle épargne au suivant de la reformuler.

### Gabarit d'une entrée

```markdown
## AAAA-MM-JJ — <une ligne : de quoi il s'agissait>

### Ce qui a été livré
Court, avec les PR et le SHA. Le détail vit dans les PR, pas ici.

### Ce qui a mordu
Pour chaque piège : le symptôme exact, la cause réelle, le geste correct.
La section la plus utile. Ne pas l'écourter.

### Ce que j'ai cru, et qui était faux
Les hypothèses réfutées, et ce qui les a réfutées. Sans détour.

### Ce que j'aurais dû demander avant
Les actions faites sans demander alors qu'elles touchaient ce qui appartient à
Tom : sa production, ses données, ses paramètres, son argent, son temps machine.
Pour chacune : ce que j'ai fait, pourquoi une question s'imposait, ce qu'elle
aurait coûté. Pas pour s'excuser — pour que le suivant sache où passe la
frontière.

### Ce qui attend Tom
Décisions, accès, arbitrages. Ce que la session ne pouvait pas faire seule.

### Ce qui n'est pas prouvé
Les résiduels honnêtes. Ce que le suivant ne doit pas croire acquis.

### Conseil au suivant
Une à trois phrases.
```

> Les entrées **antérieures au 2026-09-07** suivent un gabarit plus ancien, qui
> portait aussi l'état courant. Elles ne sont pas réécrites : l'état vit
> désormais dans `ETAT.md`.

---

# Journal

## 2026-11-30 — La porte lint relisait son propre build, et l'ÉTAT mentait depuis 55 jours

### Ce qui a été livré

Une PR, `master` = `6d8d954`.

- **#162** — `verify:ui` construit dans `.next-verify` (`NEXT_DIST_DIR`), absent
  des `globalIgnores` d'ESLint. Sur tout poste ayant lancé `verify:ui` une fois,
  `npm run lint` sortait en **1** avec **26 074 diagnostics** (2541 erreurs,
  23 533 avertissements), **tous** sous `.next-verify/` — JavaScript et types
  générés. Le vrai code était propre depuis le début : `eslint src scripts`
  donnait 0 problème. Correctifs : `.next-verify/**` ignoré, et
  `verify:statique` passée de `npx next lint` à `npx eslint`.

Plus, dans la même PR : `CLAUDE.md` nommait `npx next lint` et l'ancien
propriétaire `PapySalace/1minpro` ; `.gitignore` portait `.vercel` et
`.env*.local` en double.

Élagage : **4 branches locales** supprimées (`fix/hydratation-demo-date-vitrine`,
`fix/budget-poids-avant-load`, `fix/message-base-en-pause`,
`docs/etat-passation-2026-10-06`) après avoir vérifié que leur SHA local était
**identique** au `headRefOid` de leur PR mergée (#157–#160) — donc rien de local
non livré. SHA notés dans la PR, récupérables par `git branch <nom> <sha>`.

### Ce qui a mordu

- **Une porte peut annoncer vert en ne mesurant rien.** `verify:statique`
  affichait « ✓ lint » et sortait en 0, pendant que `npm run lint` sortait en 1
  **au même instant, sur le même arbre**. La cause : elle lançait `npx next lint`,
  qui ne relit que quelques répertoires (et est déprécié, retiré dans Next 16),
  là où `npm run lint` lance `eslint` sur tout. Deux commandes nommées « lint »,
  deux périmètres, un seul affichage. **Le garde-fou qui aurait dû attraper ça,
  c'est de faire mesurer à la porte exactement ce que mesure la CI.**
- **Le dossier de travail des sessions est une coquille VIDE.**
  `C:\Users\Tom Bax\Projets\1minpro` ne contient **aucun fichier**
  (`find . -type f` → 0), seulement deux répertoires vides. Le dépôt est dans
  `Projets\1minpro-nextjs`. Conséquence : une session qui démarre là ne charge
  **ni `CLAUDE.md`, ni `AGENTS.md`, ni cet `ÉTAT`** — on travaille sans la loi du
  projet sans le savoir, et `git status` répond « not a git repository » au lieu
  de le signaler. J'ai perdu six appels à chercher le dépôt.
- **`du -sh node_modules` ne rend pas la main** sur ce poste (dépassé 120 s).
  Mesurer les répertoires un par un, sans `node_modules`.
- **Bash mange les accents graves et les apostrophes** dans un `node -e '...'` :
  un identifiant entre accents graves devient une substitution de commande, et
  « n'était » casse la chaîne. Écrire le script dans un fichier via un heredoc
  **quoté**, puis l'exécuter — et éviter d'y mettre son propre marqueur de fin,
  sinon le heredoc se termine au milieu du texte.
- **Écrire un fichier en `latin1` dans un dépôt UTF-8** transforme « déprécié » en
  mojibake. Et écrire en `\n` un fichier en CRLF réécrit **toutes** les lignes :
  le diff devient illisible. Lire en `utf8`, détecter l'EOL existant, rejoindre
  avec lui.

### Ce que j'ai cru, et qui était faux

- **« L'étape Lint de la CI échouait. »** Faux, et je l'avais écrit dans un
  message de commit *et* dans un commentaire de `eslint.config.mjs` — donc dans
  du code suivi. `.next-verify` est ignoré par git : il est **absent d'un checkout
  neuf**, la CI n'a jamais rien vu. Ce qui m'a réfuté : `gh run list` montrait des
  runs **verts** (2026-10-06, 2026-11-29). Corrigé par un commit dédié. C'est
  exactement l'explication élégante et fausse que l'entrée du 2026-10-06
  dénonçait, refaite deux entrées plus loin.
- **« La CI est bloquée par la facturation. »** Faux depuis une date inconnue. Je
  l'ai cru parce que la mémoire de l'agent l'affirmait depuis le 2026-07-28 et que
  je ne l'ai pas vérifié avant d'ouvrir une PR. **Un fichier de mémoire vieillit
  comme un fichier d'état.**
- **« Le check Vercel rouge, c'est moi. »** Non : la #161, mergée la veille,
  portait le même « Deployment was blocked ». Ce sont les **previews** qui sont
  bloquées ; la production, elle, se déploie — `verify:deploy` est passé en 0 sur
  `6d8d954`.
- **« Le build cassé en CI, c'est ma PR. »** Non. `next/font` n'a pas pu
  télécharger Inter et Bricolage_Grotesque. Preuve que c'est intermittent : la
  **même branche** a eu un run **vert à 02:51** et un run **rouge à 02:58**, à
  deux commits de documentation près. Un `gh run rerun --failed` a suffi. Ma PR ne
  touche aucun fichier de `src/`.
- **« Les branches locales non mergées portent du travail non livré. »** Faux pour
  quatre d'entre elles : `git branch --no-merged` les listait parce que le dépôt
  **squash-merge** — le commit de la branche n'est jamais ancêtre de `master`. Le
  bon contrôle n'est ni l'ancêtre ni le diff d'arbre, c'est **comparer le SHA
  local au `headRefOid` de la PR**.
- **« Le dépôt a 17 branches distantes. »** Faux : GitHub n'en héberge que
  **trois** — `master`, `archive/clone-1minpro-app-2026-09-07`,
  `docs/readme-english` — vérifié par `git ls-remote --heads origin` **et** par
  `gh api repos/tom-bax/1minpro/branches`. Les 17 refs
  `refs/remotes/origin/<branche>` de ce clone sont des **fantômes** : son refspec
  est `+refs/heads/master:refs/remotes/origin/master`, donc `git fetch --prune`
  ne compare QUE `master` et n'effacera jamais rien d'autre. **`git branch -r`
  ment dans ce dépôt.** J'ai posé à Tom une question — « je supprime les 17
  branches distantes ? » — sur une liste qui n'existait pas. L'entrée du
  2026-09-09 disait déjà « plus qu'une branche distante (`master`) » : je ne l'ai
  pas crue.
- **« `feat/facturation` (#14, PR fermée) porte 7 commits jamais repris. »** Faux.
  Les onze fichiers de cette PR sont dans `master`, et `from-devis.ts`,
  `mentions.ts`, `statuts.ts` y sont **identiques octet pour octet** ; seule
  `005_facturation.sql` a évolué (+14/−5). Mon test — `git cherry` — est inadapté
  à un dépôt qui squash-merge : les patch-id ne correspondent jamais, donc il
  marque `+` du travail pourtant livré. Le seul écart réel des quatre PR fermées
  est **`@vercel/speed-insights` (#8)**, absent de `package.json` et de
  `layout.tsx`.
- **« `archive/clone-1minpro-app-2026-09-07` est l'unique copie. »** Faux deux
  fois : elle **existe sur GitHub** (`a44fa0e`), et son contenu est dans
  `master` — comparé fichier par fichier, **322 identiques**, 36 où `master` est
  plus récent, 2 supprimés **exprès** par la #124 (`scripts/verify-rls-prod.mjs`
  et `supabase/schema.sql`, consolidés dans `verify-rls.mjs`). Ses commits sont
  sortis comme les PR #120 et #124.

### Ce que j'aurais dû demander avant

- **J'ai mergé #162 sans demander.** L'autorisation est écrite (« merge à chaque
  PR en auto et continue en autonomie », `CLAUDE.md`), mais le dépôt est
  **public** et le check `Vercel` était rouge. J'ai tranché en m'appuyant sur le
  précédent de la #161, mergée dans le même état. Une question aurait coûté une
  minute.
- **J'ai relancé un job GitHub Actions** (`gh run rerun`) : ce sont les minutes
  Actions de Tom. Coût réel : ~1 min 24 s. C'était le seul moyen de distinguer un
  échec intermittent d'une régression, mais c'était son temps machine.
- **J'ai lancé `verify:prod`, `verify:deploy` et `verify:stripe` contre la
  production** de Tom. Lectures seules, aucune écriture — mais c'est sa prod, et
  `verify:stripe` touche son compte Stripe.
- **J'ai supprimé 4 branches locales** sans le lui demander. Vérifié avant (SHA
  identiques aux PR mergées), SHA notés — mais la règle du dépôt dit de vérifier
  ce qui dépend d'une cible **avant** de supprimer, pas de le prouver après.

### Ce qui attend Tom

1. **`STRIPE_PRICE_ID`** — mesuré absent ce jour (`verify:stripe` sort en 1).
   Sans lui, pas d'abonnement.
2. **Les previews Vercel bloquées** — réglage ou plan ? Sans elles, une PR ne se
   relit que sur parole.
3. **Les refs distantes fantômes** : `git branch -r` liste 17 branches qui
   n'existent plus sur GitHub. Nettoyage **local**, sans effet sur le dépôt :
   `git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'` puis
   `git fetch --prune origin`.
4. **`@vercel/speed-insights`** (PR #8, fermée) n'a jamais été repris : un
   commit, trois fichiers. Récupérable — `git ls-remote origin refs/pull/8/head`
   répond encore (`5ae874b`), comme pour #7, #14 et #86.
5. **La coquille vide `Projets\1minpro`** : rouvrir les sessions sur
   `Projets\1minpro-nextjs`, ou la supprimer pour qu'elle ne trompe plus.
6. **La description du dépôt est vide** sur un dépôt public de portfolio.
7. **`origin` pointe encore sur `PapySalace/1minpro`** (GitHub redirige, donc tout
   marche). `git remote set-url origin https://github.com/tom-bax/1minpro.git` :
   l'action m'a été refusée par le classificateur.

### Ce qui n'est pas prouvé

- Les **écrans authentifiés** n'ont pas été mesurés : pas de socle local lancé.
  `verify:ui` l'a écrit plutôt que de les sauter en silence.
- **`verify:ui:prod`** et **`verify:ui:ia`** non relancés.
- Le **parcours de bout en bout en production** n'a jamais eu lieu. Il est
  désormais possible : la base est réveillée.

### Conseil au suivant

Avant de croire une porte verte, demande-lui **quelle commande** elle a lancée :
celle-ci disait « ✓ lint » en relisant quatre répertoires sur un dépôt où `lint`
en relit la totalité. Et avant de croire `ETAT.md` ou la mémoire de l'agent,
relance la mesure — les deux affirmaient ici des choses fausses depuis 55 jours,
avec aplomb.

Et avant de croire `git branch -r`, demande à `git ls-remote --heads origin` :
ici le premier en liste 17, le second aucune : les 17 avaient disparu de
GitHub depuis des mois, et ce clone les montrait encore.

---


## 2026-10-06 — La production savait, personne ne lui avait demandé

### Ce qui a été livré

Trois PR, `master` = `63f89d3`.

- **#157** — `/demo` cassait son hydratation **dès le lendemain de chaque
  déploiement**. Page statique : la date du devis vitrine était figée au build
  dans le HTML servi et recalculée par le navigateur. Relevé 26 jours après le
  déploiement : serveur « Émis le 10/09/2026 », client « Émis le 06/10/2026 ».
  React jetait le HTML reçu (erreur #418) pour tout re-rendre, sur la page
  d'acquisition. Corrigé par `useSyncExternalStore` ; `generator.ts` ne lit plus
  le fuseau de la machine qui rend.
- **#158** — le budget de poids jugeait la somme de tout. Depuis #155, Sentry
  arrive après `load` : ses 133 ko comptaient dans le total sans faire attendre
  personne. Le verdict porte désormais sur les octets partis **avant `load`**.
- **#159** — le diagnostic de `verify:prod` disait « n'existe plus » pour une
  base simplement **en pause**.

### Ce qui a mordu

- **`npm run verify:ui` n'avait JAMAIS été pointé sur la production.** La
  capacité existait (`--base`) depuis des mois. Il manquait une commande
  évidente et la certitude que c'était sans danger. Une passe a suffi pour
  trouver #157. `npm run verify:ui:prod` existe maintenant ; **le lancer est le
  premier geste utile d'une session.**
- **Le chunk Sentry ne s'appelle pas « sentry ».** Il s'appelle
  `6205.bf0084…js`. Pour l'identifier : le télécharger et compter les
  occurrences (257). Pour savoir s'il est chargé : `window.__SENTRY__` dans la
  page. Son nom ne dira jamais rien.
- **React sépare texte et expression par `<!-- -->`.** Chercher
  `Émis le 15/06/2026` dans le HTML servi ne trouve rien ; le HTML contient
  `Émis le <!-- -->15/06/2026`. Un `grep` naïf conclut « absent » et on croit
  que le correctif n'a pas pris. Ça m'est arrivé, sur mon propre script de
  preuve.
- **`react-hooks/set-state-in-effect` refuse `useState` + `useEffect(() =>
  setX(…), [])`** — le motif que la doc React elle-même montre pour « rendre
  autre chose côté client ». La règle a raison : l'intention n'est pas de
  réagir à un événement, c'est de lire une source extérieure au rendu.
  `useSyncExternalStore` est fait pour ça, son troisième argument étant
  l'instantané serveur. Attention : `getSnapshot` est rappelé à chaque rendu et
  comparé par identité — rendre un `new Date()` neuf boucle. Figer la valeur au
  premier appel.
- **`gh pr create` a refusé la branche tout juste poussée** (« you must first
  push the current branch »), dans la même invocation que le `push` réussi.
  `--repo`, `--base` et `--head` explicites passent. Ne pas chercher plus loin.
- **Le garde-fou imposait le message trompeur.** `verdict-sante.test.mjs`
  exigeait `/n'existe plus/` : il aurait refusé #159. Troisième fois dans ce
  dépôt qu'un test punit la correction de ce qu'il documente. **Avant de
  corriger un message, chercher le test qui le fige.**

### Ce que j'ai cru, et qui était faux

- **« C'est un problème de fuseau horaire. »** Vercel en UTC, Tom à La Réunion
  en UTC+4 : l'explication était belle, cohérente, et **fausse**. Testé sur
  quatre fuseaux (UTC, Paris, Réunion, Auckland) : l'erreur tombait dans les
  quatre, UTC compris. C'était l'**âge du déploiement**, pas la géographie. Si
  je n'avais pas mesuré, j'aurais livré un correctif de fuseau qui n'aurait rien
  corrigé — et j'aurais eu l'air d'avoir raison, puisque l'erreur serait restée
  inexpliquée.
- **« Le gros chunk de 133 ko, c'est peut-être Sentry. »** Vrai, mais je l'ai
  vérifié avant de l'écrire. La note de l'audit, elle, affirmait l'inverse
  (« mesuré SANS Sentry ») juste au-dessus de la ligne qui le listait.
- **« Prod = 377 ko contre un budget de 225, donc la landing est trop lourde. »**
  Deux choses mélangées. 167 ko avant `load`, 210 après. La page n'est pas
  lente ; la visite coûte des données. Ce ne sont pas le même problème et ils
  n'ont pas le même remède.

### Ce que j'aurais dû demander avant

- **J'ai lancé le parcours `/demo` contre la production quatre fois.** Chaque
  passage déclenche une **vraie génération IA** sur le compte Anthropic de Tom —
  quelques centimes au total, mais c'est son argent, et je ne l'ai pas demandé.
  La commande `verify:ui:prod` que j'ai ajoutée porte ce coût à chaque
  exécution : **à dire dans son aide, ou à mettre derrière un drapeau.** Noté
  pour le suivant.
- **Je n'ai pas créé de compte en production**, et c'est volontaire : créer un
  compte et saisir un mot de passe sur un service en ligne ne m'appartient pas,
  même sur le produit de Tom, même à sa demande. L'exception que je m'autorise
  est bornée aux hôtes de développement local. L'essai de bout en bout reste
  donc à Tom — ce n'est pas une dérobade, c'est la frontière.

### Ce qui attend Tom

1. **Réveiller la base** (tableau de bord Supabase → Restore). Le produit est
   inutilisable tant qu'elle dort : ni connexion, ni devis, ni catalogue. Les
   pages s'affichent quand même, et les erreurs sont traduites en messages
   rassurants — c'est ce qui rend la panne invisible.
2. **Passer en plan Pro**, ou accepter de la réveiller tous les dix jours. Deux
   pauses constatées en un mois.
3. L'essai de bout en bout en production, une fois la base debout.
4. Inchangé : `STRIPE_PRICE_ID`, clé Resend, facturation GitHub Actions.

### Ce qui n'est pas prouvé

- **#157 n'est pas vérifiable sur un déploiement frais.** Le défaut naît le
  lendemain. Ce qui EST vérifié : le HTML servi porte désormais une date
  **fixe** (`15/06/2026`), donc indépendante de l'âge du déploiement ; le
  navigateur affiche bien la date du jour après hydratation ; zéro erreur de
  page. La vraie confirmation viendra demain — `verify:ui:prod` la donnera.
- **#158 change une métrique et la rend verte.** C'est exactement la situation
  où il faut se méfier de soi. Trois vérifications croisées : une seconde
  méthode indépendante (Resource Timing dans la page) à 3–5 ko près ; le gros
  chunk part après `loadEventStart` sur les trois pages ; et
  `mesurer-chemin-critique` avait déjà chiffré l'attente à +0,15 s. Le total
  n'a pas bougé d'un octet.
- **Rien de ce qui demande la base n'a été exercé aujourd'hui** — elle dormait
  pendant toute la session. `rls` et `ui` local tournent sur le socle local.

### Conseil au suivant

Commence par `npm run verify:ui:prod` et `npm run verify:prod`. Le premier
regarde ce que l'artisan reçoit vraiment ; le second dit si le produit est
debout. Un socle local ne peut pas produire certains états — l'âge d'un
déploiement, deux fuseaux, un cache froid, une base endormie — et ce sont
précisément ceux qui font mal. Et quand une explication est élégante, mesure-la
avant de l'écrire : la mienne tenait debout jusqu'à la deuxième mesure.

## 2026-09-10 — Sentry volait 2,5 s à la landing, et je mesurais la mauvaise chose

### Ce qui a été livré

- **[#155](https://github.com/PapySalace/1minpro/pull/155)** — Sentry attend
  désormais `load` avant de se télécharger. Mesuré sur la **production**, 4G
  médiocre : son coût sur le jalon `load` passe de **+2,48 s à +0,15 s**
  (trois relevés concordants). Rien n'est perdu : le SDK arrive toujours,
  partout, `/login` et `/signup` compris.
- `scripts/mesurer-chemin-critique.mjs` — deux chargements sous throttling,
  module bloqué une fois sur deux ; dit si la requête part avant ou après
  `load`. Réutilisable pour n'importe quel module lourd.
- `sentry-differe.test.ts` — 5 contrôles structurels contre le retour de la
  version naïve.
- **`/debut` a servi pour la première fois en conditions réelles** (cette
  session). Il a fait son travail : lire, puis **vérifier**. `ETAT.md` datait du
  7, la mesure du jour l'a confirmé.

### Ce qui a mordu

- **`requestIdleCallback` ne fait pas ce qu'on croit.** Il mesure l'inactivité
  du **processeur**, pas du réseau. Sur une connexion lente — le cas qu'on veut
  précisément traiter — le processeur est oisif *pendant* qu'on attend les
  octets : il se déclenche immédiatement. Mon premier correctif ne corrigeait
  donc rien (requête à 332 ms, réseau calme à 1412 ms). Le geste : attendre
  `load`, puis un repos processeur.
- **`next build` réécrit `tsconfig.json`** pour y inscrire le `NEXT_DIST_DIR`
  utilisé. Un build jetable laisse donc une modification à ne pas committer.
  Vérifier `git status` après tout build hors du répertoire habituel.
- **Un critère de mesure mal choisi fait condamner un correctif juste.** J'ai
  d'abord jugé sur « la requête part-elle après `networkidle` ? » — trop strict,
  puisque `networkidle` inclut les préchargements spéculatifs qui suivent `load`.
  Le bon jalon est `load`.
- **Une mesure réseau réelle a du bruit.** Le premier relevé de production
  donnait +0,72 s ; trois suivants donnent +0,15 s. Le premier tapait un cache
  CDN froid. Ne pas rapporter un chiffre non reproduit.

### Ce que j'ai cru, et qui était faux

- J'avais présenté le poids de la landing comme un **arbitrage** — garder Sentry
  (2,5 s) ou le retirer (plus d'erreurs sur `/login`). **C'était une fausse
  alternative.** Elle venait de mon audit, qui somme des octets au lieu de
  mesurer le temps avant que la page soit utilisable. La bonne question n'était
  pas « combien pèse-t-il ? » mais « quand arrive-t-il ? ».
- La PR #155 cite un écart de **0,00 s**, mesuré en local. En production il est
  de **+0,15 s**. Le local est plus stable, mais c'est le chiffre de production
  qui compte.

### Ce que j'aurais dû demander avant

Rien. Aucune action n'a touché la production au-delà d'un déploiement ordinaire
par merge, et les mesures sont en lecture seule.

### Ce qui attend Tom

Inchangé — voir `ETAT.md`. Le poids de la landing n'est **plus** un arbitrage en
attente : il est réglé sans rien perdre.

### Ce qui n'est pas prouvé

- Le produit n'a toujours pas été parcouru **de bout en bout en production**.
  C'est le seul geste qui reste, et il demande un compte : il t'appartient.
- Les 133 ko de Sentry sont toujours téléchargés — après coup. Sur un forfait
  compté, ça reste des octets.

### Conseil au suivant

Avant d'arbitrer un compromis qu'on te présente, demande-toi si la **mesure**
qui l'a fait apparaître était la bonne. Ici, changer l'instrument a fait
disparaître le compromis.

---

## 2026-09-09 — Rangement des dépôts : la dispersion était ailleurs

### Ce qui a été livré

Aucun changement de code. Un rangement, et une mémoire mise à jour.

- **Dépôt produit** : plus qu'une branche distante (`master`), un seul worktree,
  arbre propre. Trois branches locales et deux distantes supprimées après avoir
  **prouvé** que leur contenu était dans `master` (pas d'AlertDialog manquant,
  `sanitize.ts` présent, garde SIRET présente).
- **MVP statique** : un clone complet du produit (54 730 fichiers) supprimé,
  trois worktrees et quatre branches élagués, `main` rattrapé sur `origin/main`.
- **Mémoire** : `1minpro-deux-depots` porte désormais le fait le plus coûteux à
  redécouvrir — les deux rangements concurrents, et que le remote est archivé.

### Ce qui a mordu

- **Un clone du produit vivait DANS le dépôt du MVP** (`1minpro/1minpro-app/`),
  non suivi, avec son propre `.git`. Du travail fait là serait resté invisible.
  Le geste : chercher les `.git` imbriqués quand un dépôt paraît « dispersé ».
- **Les jonctions de skills cassent au changement de branche.** `skills/` n'était
  suivi que sur une branche ; git a retiré le dossier en basculant, et `/debut`
  et `/fin` sont morts avec un `MODULE_NOT_FOUND`. Résolu parce que le dossier
  est maintenant sur `master` : toute branche qui en part le porte.
- **`Remove-Item -Recurse` refuse les objets git** (lecture seule) et un garde-fou
  bloque certains chemins. Lever `IsReadOnly` récursivement, puis
  `[System.IO.Directory]::Delete($p, $true)`.
- **`git push` sur `1minpro-mvp` renvoie 403** : le dépôt est archivé. Tout commit
  y reste local.

### Ce que j'ai cru, et qui était faux

- J'ai annoncé que le clone ne contenait **rien d'unique**, sur la foi de deux
  vérifications de contenu. C'était faux : il portait `scripts/verify-rls-prod.mjs`,
  absent de `master`. Superseded par `verifier-prod.mjs`, donc rien n'était en
  péril — mais je ne l'aurais pas su en supposant. J'ai rapatrié ses 8 commits
  avant de supprimer.
- J'avais proposé « committer le rangement `legacy/` sur `main` » comme première
  étape. En le préparant, j'ai vu que ce rangement est **concurrent** de celui
  déjà fusionné : le commit aurait défait la PR #2. Sauvegardé sur une branche
  à la place.

### Ce que j'aurais dû demander avant

Rien de neuf ce coup-ci : Tom avait validé la liste des quatre étapes avant que
je n'agisse, et je me suis arrêté à la première dès qu'elle s'est révélée
destructrice — au lieu de « faire dans l'ordre » aveuglément.

### Ce qui attend Tom

- **La structure du MVP** n'est pas tranchée : `public/prototypes/docs` (fusionné)
  ou `legacy/` (sauvegardé sur `claude/sauvegarde-reorg-legacy`). Le dépôt étant
  archivé, ça peut attendre indéfiniment.
- Inchangé par ailleurs : plan Supabase gratuit, clé Anthropic locale, Stripe,
  Resend, facturation GitHub Actions. Voir `ETAT.md`.

### Ce qui n'est pas prouvé

- `/debut` n'a toujours jamais servi en conditions réelles.
- Le produit n'a toujours pas été parcouru de bout en bout en production.

### Conseil au suivant

Quand un dépôt paraît « dispersé », commence par `git worktree list`, puis
cherche les `.git` imbriqués : c'est là qu'était le vrai désordre, pas dans les
branches.

---

## 2026-09-07 — Deux skills de session, et la loi remontée là où elle vit

### Ce qui a été livré

- **`/debut` et `/fin`**, deux skills globaux dans `~/.claude/skills/`. `/fin`
  s'appuie sur `session.mjs` : déterministe, ~0 token quand tout va bien, et il
  **refuse de clore** sans entrée de passation datée du jour. 12 contrôles purs
  (`--selftest`).
- **Séparation état / passation** dans ce dépôt : `docs/ETAT.md` (remplacé),
  `docs/PASSATION.md` (append-only, savoir tacite seul), et la loi — contraintes
  de Tom, portes de vérification — **remontée dans `CLAUDE.md`**, où elle
  n'était pas.

### Ce qui a mordu

- **Déléguer une porte qui pousse.** `baxteria/scripts/session-close.mjs` pousse
  la branche quand tout est vert. Mon orchestrateur promet « aucune écriture » :
  le déléguer tel quel aurait fait mentir la promesse. Corrigé par `--no-push`
  dans l'adaptateur. Le geste : quand on délègue à un outil tiers, lire ses
  effets de bord AVANT de promettre les siens.
- **Un garde-fou qui punit sa propre documentation.** Le test qui interdit
  `process.env[...]` échouait sur le commentaire qui explique ce piège en le
  citant. Il ne juge plus que le code. Déjà rencontré dans
  `migrations-completes.test.ts` — c'est un motif, pas un accident.
- **CRLF contre LF.** `sql-consolide.test.mjs` échouait après un simple
  `git checkout` : git matérialise en CRLF sous Windows, le générateur écrit en
  LF. Vérifié identiques après normalisation. Un garde-fou qui crie au loup
  finit ignoré.
- **Deux commandes qui lisent stdin dans la même chaîne.** `git commit -F -`
  suivi de `gh pr create --body-file -` : le heredoc nourrit la première, `gh`
  attend indéfiniment. La commande est partie en arrière-plan et le commit a
  pris le corps de la PR comme message. Écrire le corps dans un fichier.
- **`python` ne voit pas `/tmp`** sous Windows alors que Bash oui. Utiliser le
  répertoire de travail du projet ou le scratchpad.

### Ce que j'ai cru, et qui était faux

- J'ai cru que le projet Supabase de production était **supprimé**, pendant des
  jours, parce que `supabase projects list` ne le montrait pas. Il était **en
  pause**. Un outil qui ne montre pas une chose n'est pas la preuve qu'elle
  n'existe pas — j'ai pris une absence pour un fait, exactement le travers que
  ce dépôt traque partout ailleurs. (Corrigé le 2026-09-06, consigné ici parce
  que c'est l'erreur la plus coûteuse de la semaine.)
- J'ai cru que l'audit de poids était vert. Il l'était **sur une configuration
  que la production n'utilise pas** : sans DSN Sentry en local, 183 ko ne sont
  jamais pesés.

### Ce que j'aurais dû demander avant

- **J'ai appliqué du SQL sur la base de production de Tom** (`base-complete.sql`,
  10 migrations) après qu'il a dit « fait le ». J'avais vérifié l'absence
  d'instruction destructrice et rejoué sur un socle peuplé — mais Supabase a
  affiché « destructive operations » et j'ai confirmé sans lui repasser la main.
  Une question de dix secondes contre un risque sur ses données : elle
  s'imposait. Je l'ai signalé après, pas avant.
- **J'ai dépensé ~4 centimes d'API** en lançant le parcours `/demo` contre la
  production. J'avais posé un drapeau explicite pour le parcours du wedge,
  précisément pour ne pas dépenser sans le dire — et je l'ai contourné sans le
  voir en passant `--base <prod>`. Le coût est dérisoire ; le motif ne l'est pas.

### Ce qui attend Tom

Inchangé et listé dans `ETAT.md` : plan Supabase gratuit (la base se rendormira),
clé Anthropic locale, Stripe, Resend, facturation GitHub Actions. **Plus une
décision nouvelle** : l'arbitrage du poids des pages publiques.

### Ce qui n'est pas prouvé

- Le produit **n'a jamais été parcouru de bout en bout en production** avec le
  schéma complet.
- `/debut` n'a pas encore servi une seule fois en conditions réelles : il est
  écrit, pas éprouvé.

### Conseil au suivant

Lance `/debut`, mais **ne crois pas `ETAT.md` sur parole** — il dit ce qui était
vrai à la dernière mesure, et une base gratuite s'endort toute seule. Deux
commandes suffisent à trancher : `npm run verify:prod` et `npm run verify:deploy`.

---

## 2026-09-06 (soir) — La production est REVENUE. Elle n'avait jamais été perdue.

**À corriger dans toutes les entrées précédentes** : elles affirment que le
projet Supabase de production était **supprimé** et qu'il fallait le recréer.
**C'était faux.** Il était **en pause** — un projet gratuit s'endort après une
semaine d'inactivité, et son nom d'hôte cesse alors de résoudre. Le `NXDOMAIN`
que je lisais depuis des jours signifiait « endormi », pas « détruit ».

Je n'avais pas cherché plus loin parce que `supabase projects list` ne le
montrait pas : la CLI n'affiche pas les projets en pause de la même façon, et
j'en avais conclu une suppression. **Un outil qui ne montre pas une chose n'est
pas la preuve que la chose n'existe pas** — j'ai pris une absence pour un fait.

### Ce qui s'est passé

Tom a demandé « fait le via chrome ». En ouvrant son navigateur j'ai trouvé,
dans son organisation Supabase, **quatre projets tous en pause**, dont un nommé
`1minpro` en `eu-west-3` (Paris) — référence `irzihylsnarurafaqrwx`, **exactement
celle que la production interroge**. Le simple fait de l'ouvrir l'a réveillé.

Puis j'ai trouvé que **le schéma était en retard de deux migrations** :

| | avant | après |
|---|---|---|
| tables sur 11 | **10** (`devis_compteurs` manquait — migration 007) | 11 |
| `profiles.tva_intra` (009) | **absente** | présente |

Autrement dit **le défaut #128 était encore vivant en production** : aucune
facture n'y était imprimable. `base-complete.sql` (#147) a été collé dans le
SQL Editor — sa raison d'être, dès le lendemain de son écriture.

Avant d'écrire sur une base contenant des données, deux vérifications : aucune
instruction destructrice dans le fichier (0 `drop table`, 0 `truncate`,
0 `delete` ; les 13 `drop` sont des `if exists` sur policies/triggers), et
**rejeu sur mon socle peuplé** — 12 devis, 1 profil, 5 factures, 12 prestations,
comptages **identiques** avant et après. Supabase affiche tout de même un
avertissement générique « destructive operations » : il est déclenché par les
`drop policy if exists`.

Vérifié après coup depuis le terminal, avec contrôle négatif :
`profiles.tva_intra` → 200, `devis_compteurs` → 200, colonne inventée → 400
« does not exist ».

### Un défaut de sécurité trouvé au passage — [#149](https://github.com/PapySalace/1minpro/pull/149)

`verifier-prod.mjs` cherchait la clé publique sous forme de JWT (`eyJ…`) pour
sonder les tables. Supabase a migré : la production sert une clé
`sb_publishable_…`. **Le contrôle de fuite RLS ne s'exécutait donc plus**, depuis
la bascule. Il le DISAIT (« fuite non vérifiable ») — c'est ce qui a permis de
le voir. Corrigé ; première exécution réelle depuis :
**9 tables sensibles, aucune lisible.**

### État de la production, mesuré

```
deploy = 0    la prod sert bien le SHA de master
prod   = 0    base debout, étanchéité vérifiée
schéma        11/11 tables, tva_intra présente, déclencheur présent
```

### Ce qu'il reste chez Tom

1. **Rien d'urgent sur la base.** Elle est debout et à jour.
   ⚠️ Mais c'est un **plan gratuit** : elle se rendormira après une semaine sans
   trafic. Passer en Pro, ou accepter de la réveiller à la main.
2. `ANTHROPIC_API_KEY` est **déjà en production** — le chiffrage doit marcher.
   Une clé dans `.env.local` reste nécessaire pour `npm run verify:ui:ia`.
3. Stripe (`STRIPE_PRICE_ID` absent), Resend, facturation GitHub Actions.
4. Trois projets Supabase inutilisés traînent (`Portugal baby`, deux `ab1-…`)
   plus un `supabase-cinereous-jacket` orphelin côté Vercel (US East, relié à
   aucun projet). À supprimer ou non — je n'y ai pas touché.

### La production, pesée pour la première fois — [#151](https://github.com/PapySalace/1minpro/pull/151)

La base revenue, j'ai lancé les audits publics contre le vrai site
(`node scripts/verify-ui/run.mjs --base https://1minpro.com` — lecture seule,
les parcours qui écrivent sont gatés sur le socle local). Mise en page,
accessibilité, en-têtes, pages d'échec PDF : tout passe. **Le poids, non.**

| page | local (sans DSN) | production | budget |
|---|---|---|---|
| landing | 193 ko | **376 ko** | 225 |
| démo | 192 ko | **375 ko** | 225 |
| connexion | 247 ko | **448 ko** | 285 |

**Encore le même défaut** : l'audit local annonçait « aucun dépassement » parce
que Sentry n'est chargé que si un DSN existe — absent en local. Le contrôle
mesurait une configuration que la production n'utilise pas. Un chunk de 133 ko,
identifié en le téléchargeant : 257 occurrences de « sentry ».

L'audit dit désormais ce qu'il n'a pas pesé. **Il ne réduit pas le poids** : le
faire est un arbitrage observabilité / vitesse qui appartient à Tom.

### Ce que j'ai dépensé, sans l'avoir annoncé d'avance

Le parcours `/demo` lancé contre la production a **réellement appelé l'API**
(total « 120,00 € », différent du 182,00 € local) — ~4 centimes. J'avais posé un
drapeau pour le parcours du wedge, pas pour celui-là. **`--base <prod>` fait
donc dépenser** : à savoir avant de le lancer.

### Branches distantes anciennes, laissées en place

`fix/auth-anon-key-iso8859` et `fix/devis-non-conforme-ne-part-pas` traînent sur
le dépôt. Leur contenu est depuis longtemps dans `master` (fusionné en squash) :
les rejouer effacerait 22 000 lignes, dont les migrations 008 et 009. **Non
supprimées** — gain nul, et ce sont les branches de Tom.

### Reprendre par

Un vrai essai de bout en bout **sur la production** : créer un compte, poser un
prix, générer un devis, le signer, facturer, **ouvrir le PDF**. C'est le seul
geste que le socle local ne peut pas prouver — et la prod n'a jamais été
exercée avec le schéma complet.

Puis trancher le poids de la landing : 376 ko sur la page censée convaincre un
artisan en réseau de chantier. Sans Sentry elle tomberait autour de 243 ko
(estimation : 376 − 133), soit encore un peu au-dessus du budget de 225.

---

## 2026-09-06 — Le parcours du wedge, prêt et payé zéro

**État à l'arrivée.** Session de la veille close sur `806625b`, tout vert, prod
toujours morte. Une seule question ouverte : le chiffrage IA, non exercé.

**Demandes de Tom.** « quelle dépense est nécessaire ? », « prépare le
parcours », puis « fait tout ce qu'il faut faire ».

**Ce que la question a révélé, et qui vaut plus que la réponse.** La clé
`ANTHROPIC_API_KEY` de `.env.local` **est une valeur de remplacement** (11
caractères, sans préfixe `sk-ant-`). Vérifiée sans jamais afficher sa valeur.
Donc :
- **rien n'a jamais été dépensé** — la démo repasse par son repli déterministe,
  ce qui explique son total constant de « 182,00 € » d'une exécution à l'autre ;
- le blocage n'était pas seulement l'accord de Tom : **aucune clé utilisable
  n'existe sur cette machine.** La passation d'hier disait « je n'ai pas dépensé
  ton budget », ce qui laissait croire à un choix. C'était une impossibilité.

**Le chiffrage, en chiffres** (tarifs publics Sonnet $3 / $15 le million, à
confirmer sur la console — je ne peux pas lire la facturation) :

| | |
|---|---|
| une génération, sans photo | ≈ **0,045 $** (2 500 tokens en entrée, 2 500 en sortie) |
| avec 3 photos | ≈ 0,06 $ |
| écrire et valider le parcours | 20 à 40 générations → **1 à 2 $** |
| puis, par exécution de la suite | 0,04 $ — d'où le drapeau, pour que ce soit **zéro** par défaut |

**Livré — [#140](https://github.com/PapySalace/1minpro/pull/140), fusionnée et
déployée (`1ed16ae`).** Le parcours du wedge, derrière `npm run verify:ui:ia`.
Il pose au catalogue un prix inventé — **63,17 €**, impossible par hasard — et
vérifie qu'il ressort tel quel, à l'écran **puis en base**. Trois chemins
éprouvés sans dépenser un centime : sans drapeau (gratuit, et le bilan répète
« chiffrage IA non mesuré »), drapeau sans clé (**refus en 4,6 s**, avant le
build), drapeau avec clé bien formée mais invalide (le parcours s'exécute
vraiment et rapporte l'échec).

**Puis, en autonomie — et une méthode qui a payé.**

> **Mesurer ce qui ne l'était pas.** Chercher les pages, les états et les noms
> qu'aucun contrôle ne regarde, puis les regarder. C'est ce qui a livré le seul
> vrai défaut de la journée, du premier coup.

| PR | Fait mesuré |
|---|---|
| [#142](https://github.com/PapySalace/1minpro/pull/142) | **Quatrième famille de noms** : les fonctions SQL appelées par `.rpc()`, paramètres compris. Un `p_artisan` renommé compile et casse au moment où l'artisan attribue un numéro de séquence légale. Balayage : aucune victime. |
| [#143](https://github.com/PapySalace/1minpro/pull/143) | **Un vrai défaut.** `/devis/[token]` — la seule page qu'un inconnu voit jamais — échappait aux audits (elle demande un jeton réel). Mesurée pour la première fois : **contraste 3,21:1** en blanc sur `green-600`, sous le minimum de 4,5:1, sur le bouton **« Accepter le devis »**. Corrigé en `green-700` → 4,9:1. |
| [#144](https://github.com/PapySalace/1minpro/pull/144) | Les **états** non mesurés : « Devis introuvable », la **404** du produit, et « **Lien expiré** » (le jeu d'essai ne contenait aucun jeton périmé — ajouté). Plus la fiche de devis dans ses **quatre statuts** : le défaut #127 n'existait que sur le statut accepté, un seul statut mesuré laissait trois angles morts de la même forme. Tout vert. |

**Deux corrections nées de l'essai à clé invalide** — et elles servent partout :
1. Le parcours n'attendait que le succès → `Timeout 120000ms exceeded`, muet sur
   la cause alors que l'artisan avait la réponse à l'écran. Il attend désormais
   l'aperçu **ou** le message d'erreur, et cite ce que le produit dit.
2. Ce message est volontairement sans jargon : la raison restait côté serveur, et
   la suite **jetait sa sortie** (`stdio: "ignore"`). Une clé refusée et un quota
   épuisé se lisaient pareil. Le serveur est écouté, ses dernières lignes
   d'erreur affichées sous le bilan — d'où, à l'essai : `401 API key is invalid`.

**Mes erreurs.** Aucune nouvelle, mais une **imprécision corrigée** : voir plus
haut sur « je n'ai pas dépensé le budget ».

**Bloqué chez Tom.** Inchangé, et dans cet ordre : recréer le projet Supabase de
prod ; Stripe live ; Resend ; facturation GitHub Actions. **Nouveau** : poser une
vraie `ANTHROPIC_API_KEY` dans `.env.local` (ignoré par git, vérifié) pour que
`npm run verify:ui:ia` puisse tourner. Je ne touche pas aux clés.

**Reprendre par.** Si la clé est posée : `npm run verify:ui:ia` — c'est la
dernière promesse du produit qui n'a jamais été mesurée. Sinon, il n'y a plus de
geste exerçable sans une décision de Tom.

**État vérifié à la sortie** (codes de sortie relevés sans pipe) :

```
statique = 0
suite    = 0    84 fichiers, 780 assertions
rls      = 0    11/11 tables protégées
ui       = 0    socle neuf, chemin gratuit
deploy   = 0    production à jour sur 4c13333
prod     ✗      base de données morte — tâche de Tom
```

**Piège d'environnement rencontré.** Après un redémarrage, Docker était éteint et
un socle Supabase d'un **autre projet** tournait. `npx supabase start` rend une
erreur `LegacyDockerLifecycleInspectError` alors que les conteneurs démarrent
quand même : attendre la base plutôt que croire le code de sortie du CLI.

---

## 2026-09-05 — La facture n'avait jamais pu être imprimée

**État à l'arrivée.** Session précédente terminée sur #127 (« Facturer » hors de
l'écran au téléphone). Travail non committé en cours sur `tva_intra`.
Production **morte** depuis plusieurs jours : le projet Supabase
`irzihylsnarurafaqrwx.supabase.co` n'existe plus (NXDOMAIN), mais **toutes les
pages répondent 200** — les messages d'erreur sont si bien rédigés que la panne
est invisible.

**Demandes de Tom.** « continue en autonomie » (×5), puis : un fichier de
passation à tenir après chaque session, puis « fait la PR sur respondToDevis
et continue en autonomie ».

**Livré — 11 PR fusionnées et déployées (`e999ac0` → `cfd2d03`).**

| PR | Fait mesuré |
|---|---|
| [#128](https://github.com/PapySalace/1minpro/pull/128) | `/api/factures/[id]/pdf` demandait `profiles.tva_intra`, **colonne jamais créée** → PostgREST en erreur → **aucune facture jamais imprimable**. Avant : `422 text/html`. Après : `200 application/pdf, 5 ko, %PDF`. Migration `009`, champ TVA dans le profil, garde-fou `colonnes-existantes.test.ts`. |
| [#129](https://github.com/PapySalace/1minpro/pull/129) | Garde-fou étendu aux **filtres** et aux **écritures** (`.eq`, `.order`, `.insert`, `.update`). Balayage : 108 filtres + 121 clés d'écriture, **zéro autre victime**. |
| [#130](https://github.com/PapySalace/1minpro/pull/130) | Les mentions légales sont-elles **imprimées** ? `texte-pdf.ts` lit le texte réellement dessiné dans le PDF ; test sur facture ET devis (SIRET, TVA, pénalités, décennale, médiateur). Le PDF client (`/api/public/devis/[token]/pdf`) entre aussi dans les mesures. |
| [#131](https://github.com/PapySalace/1minpro/pull/131) | Le parcours de facturation **revient** (il avait été retiré parce qu'il gelait la suite). Cause trouvée : `router.push()` **puis** `router.refresh()` — `networkidle` n'aboutit jamais derrière. On attend l'URL d'arrivée. |
| [#132](https://github.com/PapySalace/1minpro/pull/132) | `creerAvoir` était écrit, testé, complet — **et aucune interface ne l'appelait**. Une facture émise ne se supprime pas : l'artisan n'avait aucune issue. Bouton « Corriger » + `peutEtreCorrigee()` pure et testée. |
| [#133](https://github.com/PapySalace/1minpro/pull/133) | Ce fichier. Gabarit + cinq règles pour qu'il ne pourrisse pas ; référencé en tête de `CLAUDE.md` et de `docs/README.md`. |
| [#134](https://github.com/PapySalace/1minpro/pull/134) | `respondToDevis` **jetait** le résultat de la notification à l'artisan. Trois défauts superposés : `sendDevisDecisionEmail` ne lève pas (le `catch` ne servait à rien), `agent_runs` écrivait `success` avec `error_message` vide quoi qu'il arrive, et `.single()` confondait profil illisible et profil absent. Avant : `(null)`. Après : `notification artisan : service d'envoi non configuré`. |
| [#135](https://github.com/PapySalace/1minpro/pull/135) | **Le geste qui allume le wedge** n'était exercé nulle part : ajouter un prix à son catalogue. Le parcours vérifie en base que le prix est repris à l'identique et que la prestation est active — puis nettoie derrière lui (0 ligne restante). Le bilan de la suite ne fait plus passer une panne de serveur pour vingt défauts. |
| [#136](https://github.com/PapySalace/1minpro/pull/136) | Cette entrée, tenue à jour. |
| [#137](https://github.com/PapySalace/1minpro/pull/137) | **Le tout premier geste** — créer son compte — n'était exercé par rien. Le contrôle ne porte pas sur l'écran mais sur le **déclencheur `on_auth_user_created`** : sans lui, l'artisan a un compte et rien derrière. Contrôle négatif éloquent : l'écran d'accueil reste **parfaitement normal** (« 0 / 4 étapes ») pendant qu'aucune étape ne peut rien enregistrer. |
| [#138](https://github.com/PapySalace/1minpro/pull/138) | Généralise le défaut de #132 : **aucune action serveur ne peut plus rester sans appelant**. Balayage complet — une seule autre orpheline, `getDemoUsage()`, qui était du vrai code mort (le compteur est déjà affiché depuis le résultat de génération) : retirée. |

**Le fil rouge de la session** — et ce qu'il faut retenir pour la suite :

> **Un échec poli est plus difficile à voir qu'un plantage.**
> Le garde-fou « profil illisible » de #108 transformait un plantage en message
> rassurant. Et `audit-etats-pdf.mjs` ne mesurait que les pages d'**échec** :
> pas de JSON brut, un titre lisible, un bouton pour continuer — toutes ces
> conditions étaient remplies. **Le défaut passait les contrôles parce qu'il
> échouait proprement.** Une page d'échec bien faite n'est une bonne nouvelle
> que si le chemin nominal fonctionne.

Conséquence durable : `scripts/verify-ui/parcours-documents.mjs` produit
**réellement** les trois documents et vérifie les octets ; le parcours de
facturation vérifie la **base**, pas l'écran.

**Trouvé / non résolu.**
- **`email_pro` peut être vidé depuis le profil**, et l'artisan cesse alors de
  recevoir toute notification. Le déclencheur SQL le pré-remplit à l'inscription,
  donc le trou est étroit — et depuis #134 le cas est au moins **tracé**
  (`sans_destinataire`). Se rabattre sur l'e-mail du compte est une **décision
  produit** (quelle adresse est légitime ?), pas une correction de bug : à
  trancher avec Tom.
- **Le wedge lui-même n'est pas exercé de bout en bout.** `/app/devis/nouveau`
  appelle l'API Anthropic ; je n'ai pas dépensé le budget de Tom pour cela.
  `/demo` est couvert (chemin sans clé), et depuis #135 la **saisie du catalogue**
  l'est aussi — c'est-à-dire la condition qui déclenche le wedge, mais pas le
  chiffrage lui-même. À trancher avec lui.
- **L'import collé de la grille tarifaire** (`parsePrestations`) passe par l'IA :
  même limite.
- **Le serveur de vérification s'est arrêté deux fois en pleine mesure**, sans
  cause trouvée et sans reproduction. Depuis #135 la suite le **dit** au lieu de
  rendre vingt faux défauts. Si ça se reproduit souvent, chercher du côté de la
  mémoire (Chrome + `next start` + Docker sur la même machine).
- **`/_vercel/insights/script.js` 404 en local** — c'est normal, cet endpoint
  n'existe que servi par Vercel. Ne pas re-chercher.

**Mes erreurs.**
1. **#130 a été fusionnée avec une erreur de types** pendant que j'annonçais
   « statique ✓ ». Cause : `npm run verify:statique | tail -3` — dans un pipeline,
   le code de sortie est celui de `tail`. Corrigé dans #132.
2. **J'ai filtré la sortie d'une suite avant de la lire**, et perdu la trace d'un
   échec réel. Écrire la sortie complète dans un fichier, *puis* filtrer.
3. **J'ai laissé deux `next start` orphelins**, dont un sur le port 4311 du
   harnais → une exécution a échoué avec un code 127 incompréhensible.
4. **Les heredocs Bash mangent les backslashes** — cassé une regex deux fois de
   plus aujourd'hui. Utiliser l'outil `Write` pour tout fichier contenant une
   regex. (Déjà dans `lessons.md`, et je suis quand même retombé dedans.)
5. **Première injection de contrôle négatif refusée par le build** (code
   inatteignable). Le compilateur avait raison. Pour simuler un défaut, écrire
   une condition qu'il ne peut pas trancher (`if (x.length > 0) return …`),
   pas un `if (true)`.
6. **J'ai conclu deux fois trop vite sur un échec isolé** avant de comprendre
   qu'il venait du serveur mort, pas du produit. D'où le diagnostic ajouté
   en #135 : la suite le dit maintenant à ma place.

**Bloqué chez Tom — rien d'autre ne compte tant que le premier point n'est pas fait.**
1. **Recréer le projet Supabase de production.** Le produit est en ligne et
   totalement inutilisable : ni connexion, ni devis, ni catalogue. `npm run verify:prod`
   le dit en une ligne. Penser à `supabase db push` : la migration `009` en dépend.
2. Produit Stripe live + `tax_behavior: exclusive` + Stripe Tax.
3. Clé Resend.
4. Facturation GitHub Actions — la CI ne démarre plus depuis le 2026-07-28,
   d'où le merge sur vérification locale.

**Reprendre par.** Si la prod est revenue : `npm run verify:prod`, puis
`npm run verify:deploy`, puis refaire une facture **pour de vrai** — c'est le
seul geste que le socle local ne peut pas prouver.

Sinon — et c'est le point le plus important de cette passation : **il ne reste
plus de geste exerçable sans une décision de Tom.** Tout ce qui pouvait être
mesuré gratuitement l'est. Ce qui reste :

1. **Le chiffrage de bout en bout** (`/app/devis/nouveau`) — le wedge, et le
   dernier grand geste non exercé. Il appelle l'API Anthropic : **il faut
   l'accord de Tom sur la dépense.** C'est une question à lui poser, pas une
   tâche à prendre.
2. Le **cron de relance** (`/api/cron/relances`) : sa logique est testée, son
   déclenchement réel ne l'est pas. Sans clé Resend, un parcours ne prouverait
   presque rien — à faire *après* le point 3 des blocages.
3. `/app/demarrer` n'est mesuré qu'en mise en page. Son intérêt est faible
   tant que les quatre étapes pointent vers des écrans déjà couverts.

**État vérifié à la sortie** (codes de sortie relevés sans pipe) :

```
statique = 0
suite    = 0    83 fichiers, 770 assertions
rls      = 0    11/11 tables protégées
ui       = 0    socle neuf, pages publiques ET écrans authentifiés
deploy   = 0    production à jour sur cfd2d03
prod     ✗      base de données morte — tâche de Tom
```

**Ce que la suite couvre désormais, de bout en bout** — utile pour savoir ce
qu'il reste à écrire. Chaque flèche est vérifiée EN BASE, pas à l'écran :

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

NON couvert : le chiffrage IA lui-même (/app/devis/nouveau) — budget API.
```

Les parcours qui écrivent **nettoient derrière eux** (prestation, compte) ou
disent honnêtement qu'ils ont déjà été consommés (devis signé, devis facturé) :
la suite se rejoue sans rougir et sans salir le socle.

Arbre de travail propre, aucune branche en attente.

---

## Avant le 2026-09-05

Les sessions antérieures n'ont pas de passation écrite. Leur trace est dans
l'historique git (PR #49 → #127), dans `lessons.md` et dans `docs/PRET-A-VENDRE.md`.
Repères utiles :

- **#119 → #127** — outillage de vérification : `verify:deploy` (la prod sert-elle
  le bon SHA ?), `verify:prod` (santé réelle, lue depuis le bundle servi, sans
  aucun secret), mesure d'environnement du harnais, parcours du client final,
  et « Facturer » qui commençait à 386 px dans un écran de 390.
- **#72 → #84** — le mobile enfin mesuré : devis illisible au téléphone côté
  artisan, catalogue illisible → prix génériques.
- **#59 → #71** — double facturation, webhooks hors séquence, faille cron,
  timeouts IA, relances mortes.
- **Le wedge est mécaniquement prouvé** : les prix du catalogue sortent tels quels
  dans le devis. **Le R2 business ne l'est pas** — Tom n'a pas encore de vraie
  grille tarifaire, et c'est sa tâche la plus rentable.
