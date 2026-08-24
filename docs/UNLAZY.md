# unlazy — la complétion se prouve, elle ne se déclare pas

> « Écrire le registre d'acceptation d'abord. Exécuter des contrôles relus.
> Rejouer le travail rendu. Ne rapporter que ce que la preuve soutient. »

`unlazy` ([Leonxlnx/unlazy](https://github.com/Leonxlnx/unlazy), MIT) est une
discipline de complétion pour le travail d'agent : on écrit **avant** de coder
la liste des résultats observables à atteindre, chacun assorti d'une commande
qui sait le décider, et on ne rédige pas de rapport tant qu'un résultat requis
n'est pas atteint **avec sa preuve**.

Ce document dit comment elle s'applique **à ce dépôt**.

## Installation

```text
~/.claude/skills/unlazy     (Claude Code)   ·   invocation : /unlazy
```

Épinglée au commit `754d9a6`. Node 16+, zéro dépendance d'exécution.

> **Un test de l'outil échoue sur Windows, et ce n'est pas un défaut de l'outil.**
> `writeback: a result cannot certify a gate whose oracle changed in flight`
> réécrit le registre 220 ms après le lancement pour simuler une modification en
> vol. Or le démarrage de Node plus l'analyse prennent ici **184 à 680 ms** : le
> test perd la course une fois sur deux. Rejoué avec 1,5 s de marge, le
> comportement protégé est **intact** — le résultat périmé est détecté, il n'est
> pas écrit, le gate reste non atteint et le registre plus récent n'est pas
> écrasé. `18/19` sur cette machine, sans conséquence.

## Le contrat, en une ligne

Un gate exécutable n'est atteint que si son processus **sort en 0** *et* que sa
sortie **contient `EXPECT:`**. Une case cochée dont la preuve est absente ou
`pending` reste **non atteinte**.

```markdown
- [ ] G1: aucune policy RLS n'ouvre de lignes sans prédicat d'appartenance
  CHECK: node scripts/verify-rls.mjs
  EXPECT: verification RLS reussie
  EVIDENCE: pending
```

## Les vérifications de ce dépôt

| commande | ce qu'elle décide |
|---|---|
| `npm run verify:statique` | types et lint, avec un marqueur de succès explicite |
| `npm run verify:suite` | la suite tourne **et** n'a sauté aucun fichier |
| `npm run verify:rls` | aucune policy RLS n'ouvre de lignes sans rattachement à l'appelant |
| `npm run verify:ui` | 6 mesures dans un vrai Chrome (mise en page, a11y, en-têtes, pages d'échec PDF, poids, parcours démo) |
| `npm run verify:tout` | les quatre, dans l'ordre |

## Écrire un gate qui sait échouer

Le vérificateur ne prouve **que l'oracle déclaré**. Il ne sait pas si un titre
en français et du code shell veulent dire la même chose. Quatre règles, chacune
née d'une erreur réelle faite ici :

**1. Un marqueur de succès, imprimé après toutes les assertions.**
Jamais « la sortie est vide » : `npx` intercale ses propres lignes, et
`tsc --noEmit` ne dit rien quand tout va bien. D'où `scripts/verify-statique.mjs`.

**2. Un contrôle négatif avant de croire une absence.**
Avant de faire confiance à un audit qui affirme « aucun défaut », on lui donne
le défaut **connu** et on exige qu'il échoue. `rls-audit.test.ts` rejoue le
prédicat fautif exact de la migration 002. `listes-plafond.test.ts` et
`checkout-garde.test.ts` éprouvent leurs détecteurs sur des sources fautives
synthétiques — puis les défauts ont été **réintroduits dans les vrais fichiers**
pour vérifier que les garde-fous tombent.

**3. Un audit doit prouver qu'il a inspecté quelque chose.**
La première version de `verify-rls.mjs` a rendu `0/0 tables protegees` — **vert**.
La cause : `new RegExp("create\s+table")` écrit dans un **littéral de chaîne**,
où `\s` vaut `s`. La regex ne matchait rien, l'audit n'inspectait rien, et il
concluait que tout allait bien.

> Utiliser des **regex littérales** (`/create\s+table/`), jamais `new RegExp`
> avec des échappements en chaîne. Et faire assertion sur le nombre d'éléments
> inspectés : `expect(pages.length).toBeGreaterThanOrEqual(8)`. Un contrôle qui
> passe à vide est pire que pas de contrôle — il donne une garantie fausse.

**4. Mesurer les chiffres, ne pas les recopier.**
`CENTIMES_ATTENDUS` est **dérivé** de `PRO_PRICE_EUR`, pas écrit `2900` dans le
test : sinon le test passerait même si l'offre affichée changeait.
`verify-suite.mjs` compte les fichiers de test **sur le disque** et exige que
vitest en ait exécuté autant — les deux nombres sont mesurés, puis comparés.

## Ce qui est versionné, ce qui ne l'est pas

Les **scripts de vérification**, les **garde-fous** et ce document sont
versionnés : ils valent pour tout le monde, à chaque exécution.

L'état de travail d'unlazy (`.unlazy/`, approbations, hook) est **ignoré** : il
contient des chemins absolus et des approbations liées à une machine, à un shell
et à un `PATH`. Le registre d'une session est un brouillon de travail ; ce qui
doit survivre s'écrit dans `docs/` et dans des tests.

## Sécurité

`CHECK:` est du code shell, exécuté avec les droits et l'environnement de
l'appelant. Un registre hérité se lit d'abord **sans rien exécuter** :

```bash
node ~/.claude/skills/unlazy/scripts/gate-check.mjs --status GATES.md
```

L'approbation n'est pas un bac à sable : elle atteste qu'une commande **peut**
tourner, pas qu'elle mesure ce que son titre annonce.

## Le piège qui fait lire « non atteint » là où tout va bien

L'approbation **lie le `--timeout`**, au même titre que la commande, le
répertoire et le shell. Rejouer un registre avec une autre valeur invalide
l'approbation : les gates ne s'exécutent pas, elles s'affichent en
`APPROVAL REQUIRED`, et le bilan les compte **non atteintes**. Rien n'a
régressé — elles n'ont simplement pas tourné.

Ici, `verify:ui` demande une marge large alors que les feuilles tiennent en
300 s. D'où deux commandes distinctes, et surtout pas une seule :

```bash
# les feuilles — timeout 300, celui de leur approbation
node ~/.claude/skills/unlazy/scripts/gate-check.mjs --root . --cwd . \
  --reverify --jobs 1 --timeout 300 .unlazy/finition/gates/leaf-*.md

# le nœud — timeout 900 pour verify:ui ; son N1 rappelle les feuilles en 300
node ~/.claude/skills/unlazy/scripts/gate-check.mjs --root . --cwd . \
  --reverify --timeout 900 .unlazy/finition/GATES.md
```

Passer les quatre fichiers à une seule invocation en `--timeout 900` fait
apparaître **sept** gates vertes comme non atteintes. Le symptôme : sept lignes
`APPROVAL REQUIRED` dans la sortie, et `reran:` bien plus bas que le nombre de
gates exécutables.

### Et le corollaire, plus retors : `--approve` ne RÉÉCRIT pas un enregistrement

L'approbation d'une gate est figée par sa **première** exécution. Relancer plus
tard avec `--approve` et un `--timeout` différent **ne met pas à jour**
l'enregistrement existant : le mode approbation exécute la gate, mais n'écrit un
enregistrement que s'il n'y en avait aucun.

Conséquence concrète, constatée ici : une gate approuvée un jour à
`--timeout 600` reste épinglée à 600 000 ms. Rejouée sans `--approve` à
`--timeout 900`, elle réclame une approbation — alors qu'elle vient de passer.
Une gate ajoutée plus tard au même fichier, elle, porte le timeout du jour. Deux
gates voisines du même ledger peuvent donc être liées à des timeouts différents,
sans que rien ne le montre.

Le diagnostic tient en une commande — les enregistrements sont lisibles :

**Et ce remède ne suffit pas.** Testé ici : après suppression des
enregistrements périmés, une exécution `--approve` a bien exécuté les quatre
gates concernées — elles sont passées, `ALL MET` — mais **n'a écrit aucun
enregistrement** pour elles. Le rejeu suivant les redemandait donc en
approbation, à l'identique. Une cinquième gate, ajoutée plus tard au même
fichier, gardait quant à elle son enregistrement et passait sans rien demander.

Conséquence pratique pour ce dépôt : **la gate d'intégration ne rappelle pas
`gate-check --reverify` sur les ledgers enfants.** Elle rejoue **les mêmes
oracles, directement** (`.unlazy/finition-2/GATES.md`). La propriété prouvée est
identique — c'est la commande qui décide, pas le ledger qui l'entoure — et elle
ne dépend plus d'un magasin d'approbations dont le comportement nous échappe.

> La règle de fond reste celle d'unlazy : **un écart d'environnement est une
> vérification en échec à résoudre, jamais une preuve de succès.** Ce document
> en est l'application — on écrit ce qui a été mesuré, pas ce qu'on espérait.

Les enregistrements se lisent avec :

```bash
node -e "const fs=require('fs'),p=require('os').homedir()+'/.unlazy/approved';for(const f of fs.readdirSync(p)){const d=JSON.parse(fs.readFileSync(p+'/'+f));console.log(d.gate,d.oracle.timeoutMs,d.file)}"
```
