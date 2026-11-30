# Socle local — une vraie base, jetable, sur ta machine

> Ce document existe parce que deux vérifications étaient **impossibles** sans
> base de données : exécuter réellement les migrations, et mesurer les écrans
> authentifiés dans un navigateur. Les deux sont désormais faites.

## En trois commandes

```bash
npx supabase start                          # démarre Postgres + Auth + PostgREST (Docker)
node scripts/db-local.mjs --reinitialiser   # migrations 000→008 + jeu d'essai
npm run verify:ui:app                       # mesure les écrans /app/** avec une vraie session
```

Rien à exporter : `verify:ui:app` lit lui-même les identifiants du socle et les
passe au serveur qu'il mesure. C'est un correctif, pas un confort — sans eux,
l'application lisait `.env.local` (des valeurs de remplacement), la connexion
échouait, et le message accusait le socle en proposant de le réinitialiser. La
suite désignait la mauvaise cause sur un socle parfaitement posé, et chaque
diagnostic coûtait un build complet.

Le socle **écrase** toute base distante configurée dans l'environnement, y
compris correctement : ouvrir une session sur une base réelle ferait des mesures
sur de vraies données d'artisans. Si le socle ne répond pas, la suite refuse de
mesurer plutôt que de mesurer à côté.

Pour arrêter : `npx supabase stop`. Pour tout effacer : `npx supabase stop --no-backup`.

## Exécuter le cron de relance pour de vrai

Cette tâche planifiée écrit **aux clients de l'artisan**. Elle n'avait jamais
été exécutée : ses correctifs (tri par ancienneté, compte exact, budget de
temps, lectures groupées) n'existaient que sur le papier. Le socle local permet
de la lancer sans qu'aucun email ne parte — sans `RESEND_API_KEY`, l'envoi est
simulé et le compteur de relances n'est **pas** incrémenté.

```bash
export $(node scripts/db-local.mjs --identifiants | grep SUPABASE)
export NEXT_DIST_DIR=.next-verify CRON_SECRET=secret-de-test-local
npx next start --port 4312 &
curl -H "Authorization: Bearer secret-de-test-local"   http://localhost:4312/api/cron/relances
```

Attendu avec le jeu d'essai (3 devis envoyés il y a plus de 4 jours) :

```json
{"enAttente":3,"scanned":3,"horsFenetre":0,"candidates":3,
 "relaunched":0,"skipped":3,"restants":0,"errors":[]}
```

Trois choses valent d'être vérifiées à cette occasion, et l'ont été le
2026-09-05 :

- **sans en-tête `Authorization`, la route répond 401.** C'est un endpoint
  sortant : le skip gracieux des services optionnels ne s'y applique pas ;
- **aucune écriture** n'a lieu quand l'email ne part pas — `relances_count`
  reste à 0. Un compteur incrémenté sur un envoi simulé ferait perdre des
  relances en silence ;
- **deux passages consécutifs rendent le même résultat.** Le cron est stable.

Penser à arrêter le serveur ensuite : sur Windows, `taskkill /PID <pid> /T /F`
en trouvant le PID par `netstat -ano | findstr :4312`. Un `next start` qui
survit squatte le port et sert un build périmé à l'exécution suivante.

## Ports — bloc 546xx, volontairement décalé

| service | port |
|---|---|
| API (PostgREST, Auth) | `54621` |
| Base Postgres | `54622` |
| Studio | `54623` |
| Boîte mail (Mailpit) | `54624` |

Les ports par défaut de Supabase (543xx) sont utilisés par d'autres projets sur
la machine de développement. Un bloc dédié évite surtout **d'arrêter par erreur
le stack d'un autre projet** en croyant arrêter le sien.

## Ce que le script sait faire

| commande | ce qu'elle prouve |
|---|---|
| `--reinitialiser` | les 10 migrations (`000` → `009`) s'appliquent **dans l'ordre de production** sur une base neuve, et le jeu d'essai se pose |
| `--volume` | porte la liste à **1 262 devis** — le seul régime où le défaut de plafond était visible |
| `--rejouer` | rejoue les 10 migrations et compare **l'empreinte des policies avant/après** : l'idempotence est mesurée, pas commentée |
| `--auditer-rls` | lit `pg_policies` sur la **vraie base** — ce que Postgres applique, pas ce que le dépôt écrit |
| `--sonder-anon` | requête HTTP réelle en rôle `anon`, **avec contrôle positif** |
| `--identifiants` | imprime les trois variables d'environnement du stack local |

### Deux détails qui décident de la validité de tout le reste

**Les droits sont restaurés après `drop schema public cascade`.** Cette commande
détruit aussi les `GRANT` que Supabase pose pour `anon`, `authenticated` et
`service_role`. Sans eux, une sonde anonyme ne lit **rien — quelle que soit la
RLS**, et l'audit rendrait un vert qui ne prouve strictement rien.

**La sonde anonyme commence par un contrôle positif.** Elle pose délibérément
une policy ouverte, vérifie qu'`anon` lit bien une ligne, puis la retire — et
seulement ensuite mesure. Sans ce contrôle, une URL fausse, un droit manquant ou
un stack éteint produiraient le même silence qu'une base parfaitement étanche.

## Le compte de vérification

`verification@1minpro.test` — un artisan **installé** : SIRET, assurance
décennale, médiateur, taux horaire, catalogue de 12 prestations, 12 devis
couvrant les quatre statuts, 3 factures. Un profil incomplet ferait rendre les
écrans de mise en route au lieu des écrans à mesurer, et bloquerait les PDF.

Son mot de passe est **en clair** dans `supabase/seed-verification.sql`. Ce n'est
pas un secret : il n'ouvre qu'une base jetable dont les clés d'API sont déjà les
clés de démo publiques de Supabase, identiques sur toutes les machines. Il est
lisible exprès — sans lui, `verify:ui` ne peut pas ouvrir de session, et les
écrans authentifiés redeviennent non mesurés.

## Ce que ça a permis de trouver

- **Les migrations 001 et 005 n'étaient pas rejouables** : leurs `create policy`,
  `create trigger` et `create table` n'avaient pas de garde. Or les migrations
  de ce dépôt sont appliquées **à la main**, en collant du SQL — une migration
  qui échoue à mi-parcours laisse un état partiel, et rien ne dit où l'on en
  était. Les huit se rejouent désormais sans rien changer.
- **La 008 n'avait jamais été exécutée**, nulle part. Elle l'est maintenant, et
  la sonde anonyme prouve qu'après elle, `anon` ne lit aucune ligne des neuf
  tables sensibles.
- **Les neuf écrans `/app/**` sont mesurés** à 375 et 390 px, accessibilité
  comprise. Ils ne l'avaient jamais été.

## Le piège qui a coûté un faux diagnostic

Avec une URL Supabase **réelle** mais `SUPABASE_SERVICE_ROLE_KEY` **vide**, les
routes PDF lèvent une erreur de validation d'environnement *avant* d'atteindre
leur gestionnaire, et répondent **500 avec un corps vide**. La suite a alors
rendu huit échecs décrivant un défaut du produit… qui n'existait pas.

Avec des valeurs de remplacement partout, ces mêmes routes empruntent un chemin
géré et rendent bien leur page de marque. **Les deux situations cohérentes se
mesurent ; c'est le mélange des deux qui ment.**

`verify:ui` refuse désormais de démarrer sur cette incohérence, et nomme la
variable manquante. C'est sa quatrième auto-protection, et la seule qui ait été
ajoutée après avoir été trompé pour de vrai.

Toujours poser l'environnement avec :

```bash
node scripts/db-local.mjs --identifiants
```

qui imprime les **trois** variables, jamais deux.
