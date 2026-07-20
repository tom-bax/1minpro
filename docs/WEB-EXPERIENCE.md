# Expérience web — compagnon de chantier

Ce document est la référence de la surface publique 1minpro. Il évite qu’une future page revienne à une landing SaaS générique ou qu’une promesse dépasse le produit livré.

L’interface applique le système de marque [Temps maîtrisé](./brand/brand-kit.md) : bleu encre, vert ardoise, terre cuite, papier chaud et chronomètre construit autour du chiffre 1.

## Positionnement

**Job utilisateur :** transformer ce qui est constaté sur le chantier en devis relisible, sans ressaisie le soir.

**Audience :** artisan du bâtiment, souvent sur téléphone, avec peu de temps et une attention fragmentée.

**Promesse :** « Le chantier dicte. Ton devis prend forme. » Le résultat est toujours présenté comme un brouillon à relire — jamais envoyé sans validation humaine.

**Différence :** la photo et la voix sont l’entrée ; le catalogue et les prix réels de l’artisan sont la base ; les totaux sont recalculés côté serveur.

## Direction visuelle

- Béton clair `#f4f1ea`, papier `#fffefb`, bleu nuit `#172b3d`.
- Vert ardoise `#2f6668` pour les actions secondaires ; terre cuite `#b9562f` réservée à l’action principale et aux vérifications.
- Répartition cible : 68 % papier, 22 % encre, 7 % vert ardoise, 3 % terre cuite. La couleur signal ne forme jamais une grande surface décorative.
- Inter pour le corps, Bricolage Grotesque pour le titrage.
- Angles modérément adoucis, surfaces ouvertes et filets réservés aux séparations utiles. Les repères de cote et sections numérotées restent des accents, pas une grille omniprésente.
- La composition évoque le dossier de chantier par quelques détails précis, tout en restant fluide, chaleureuse et contemporaine.
- L’aperçu produit est visible dès le premier écran en desktop et sous forme de synthèse avant le premier scroll sur mobile. Les visuels décoratifs ne remplacent jamais une interface réelle.
- La photographie montre un geste de métier authentique. Sa source et sa licence sont consignées dans le brand kit.

Les tokens de la surface publique sont regroupés dans `src/app/(public)/landing.css`. La démo possède ses variables compatibles dans `src/app/demo/demo-theme.css`.

## Parcours public

1. `/` montre immédiatement l’entrée photo/voix, le chiffrage et le document obtenu.
2. `/demo` permet trois générations sans compte et mène explicitement à `/signup` après le résultat.
3. `/signup` et `/login` conservent le contexte chantier et les mêmes repères visuels.
4. `/devis/[token]` privilégie la lecture mobile, le PDF et l’acceptation ou le refus explicite.
5. Les pages légales sont accessibles depuis le pied de page et l’inscription.

## Contrat de contenu

- Tutoiement direct, phrases courtes, vocabulaire d’artisan plutôt que jargon SaaS.
- Une capacité n’est présentée comme disponible que si son flux existe dans le code et peut être exercé.
- Une photo aide à repérer les travaux ; elle ne fournit pas une mesure fiable sans échelle. Le texte doit demander confirmation des quantités.
- Stripe couvre aujourd’hui l’abonnement 1minpro, pas l’encaissement des factures clients.
- La conformité PDF actuelle et la facture électronique structurée sont deux sujets distincts. Selon le calendrier officiel consulté le 19 juillet 2026, les TPE et micro-entreprises doivent pouvoir émettre des factures électroniques à compter du **1er septembre 2027**. Aucun statut « prêt » n’est affiché avant intégration et vérification du flux via plateforme agréée.

Source réglementaire primaire : [Ministère de l’Économie — facturation électronique](https://www.economie.gouv.fr/tout-savoir-sur-la-facturation-electronique-pour-les-entreprises).

## Responsive et accessibilité

- Cible de contrôle : 44 px minimum ; CTA principal pleine largeur sur petit écran.
- Aucun texte ou prix ne dépend du survol ; les actions ont un focus visible.
- Un lien d’évitement mène au contenu principal.
- Les labels de formulaire restent visibles et les modes mot de passe/lien magique exposent leur état avec `aria-pressed`.
- Le premier écran doit rester compréhensible à 390 px de large et sans animation.

## Péages de livraison

Avant publication :

```powershell
npm run test
npm run test:coverage
npm run lint
npm run build
```

Puis vérifier réellement `/`, `/demo`, `/signup`, `/login`, les trois pages légales et un devis partagé, en mobile et ordinateur. Lire le diff final, rechercher les promesses réglementaires obsolètes et confirmer qu’aucune clé ni donnée personnelle n’est incluse.

La publication reste également bloquée tant que `LEGAL_ADDRESS` ne contient pas l’adresse professionnelle complète dans l’environnement de production.
