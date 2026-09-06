# 🤝 Passation de session — 1minpro

**À lire en PREMIER, avant toute action.** Une entrée par session, la plus récente
en haut. Ce fichier répond à trois questions, et à rien d'autre :

1. **Où en est-on vraiment ?** (état mesuré, pas supposé)
2. **Qu'est-ce qui bloque, et chez qui ?** (moi, Tom, un tiers)
3. **Par quoi reprendre ?** (la prochaine action, pas une liste de vœux)

---

## Comment écrire son entrée — protocole

À la fin de chaque session, ajouter une entrée **en haut** de la section
« Journal », en suivant le gabarit ci-dessous. Cinq règles :

- **Ne pas recopier ce que git montre déjà.** Les commits et les PR racontent le
  *quoi*. La passation raconte le *pourquoi*, le *ce qui reste faux*, et les
  *impasses*. Citer les numéros de PR suffit à faire le lien.
- **Ne pas dupliquer `lessons.md`.** Une leçon durable (« ne jamais X ») va dans
  `lessons.md`. Ici on note l'état et la suite. Un renvoi suffit.
- **Chiffres mesurés, jamais estimés.** « 81 fichiers / 760 assertions »,
  « 200 application/pdf, 5 ko » — pas « les tests passent ».
- **Dire ce qu'on n'a PAS fait**, et pourquoi. Un contrôle sauté qu'on tait
  finit par se lire comme un contrôle qui passe.
- **Écrire ses propres erreurs.** Elles coûtent plus cher à la session suivante
  qu'à celle qui les commet.

### Gabarit

```markdown
## AAAA-MM-JJ — <titre en une ligne>

**État à l'arrivée** — ce que la session précédente avait laissé.
**Demandes de Tom** — ses mots, pas ma reformulation.
**Livré** — PR fusionnées, une ligne chacune, avec le fait mesuré.
**Trouvé / non résolu** — défauts vus et non corrigés, avec la raison.
**Mes erreurs** — ce que j'ai raté, et le réflexe qui en découle.
**Bloqué chez Tom** — ce qui n'avance pas sans lui.
**Reprendre par** — la prochaine action concrète.
**État vérifié à la sortie** — commandes lancées, codes de sortie relevés.
```

---

## Contexte permanent (ne change presque jamais)

| Quoi | Où |
|---|---|
| Le produit | `PapySalace/1minpro`, Next.js 15, branche **`master`**, déployé sur Vercel |
| Autre dépôt | `1minpro-mvp` (HTML statique) — **archivé**, ne pas y toucher |
| Instructions | `CLAUDE.md` + `AGENTS.md` |
| Leçons durables | `lessons.md` |
| Architecture | `docs/ARCHITECTURE.md` |
| Socle local | `docs/SOCLE-LOCAL.md` |
| Fin de session mécanique | `docs/SESSION-WORKFLOW.md` (`npm run preflight`, `npm run wrap`) |

### Contraintes posées par Tom, toujours en vigueur

- **Secrets** — ne JAMAIS saisir, lire ou manipuler une clé API (Stripe `sk_`/`whsec_`,
  Resend, Supabase `service_role`). Les poser dans Vercel est la tâche de Tom.
- **Direction visuelle = source de vérité, NE PAS la recréer.** Interdits : dégradés
  décoratifs de startup IA, cartes SaaS interchangeables, quadrillage omniprésent,
  bordures épaisses partout, illustrations abstraites, formulations marketing vagues.
- **Workflow git** — branche `feat/*` ou `fix/*` → PR → **squash merge**. Jamais de
  push direct sur `master`. Jamais de reset brutal.
- **Architecture** — PAS de `middleware.ts` (supprimé volontairement : casse l'Edge Runtime).
- **Skip-gracieux** — l'absence d'un service optionnel ne doit jamais casser une page.
  **Exception : jamais sur un endpoint sortant.**
- **Zéro jargon technique visible par l'artisan.**
- **Autonomie** — « merge à chaque PR en auto et continue en autonomie ».
- **Standard de complétion** — « The marginal cost of completeness is near zero with AI.
  Do the whole thing. Do it right. […] Never present a workaround when the real fix
  exists. The standard isn't "good enough" — it's "holy shit, that's done." »

### Portes de vérification

```bash
npm run verify:statique   # types + lint
npm run verify:suite      # Vitest, avec compte de fichiers et d'assertions
npm run verify:rls        # 11/11 tables protégées
npm run verify:ui:app     # navigateur réel, pages publiques ET écrans authentifiés
npm run verify:deploy     # la prod sert-elle bien le SHA de master ?
npm run verify:prod       # santé réelle de https://1minpro.com
npm run db:local          # réinitialise le socle Supabase local + jeu d'essai
```

> ⚠️ **Relever les codes de sortie SANS pipe.** `npm run verify:statique | tail -3`
> renvoie le statut de `tail`, donc `0` : un `&&` derrière ne garde plus rien.
> Faire `npm run verify:statique > /tmp/x.txt 2>&1; echo $?`.

---

# Journal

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
