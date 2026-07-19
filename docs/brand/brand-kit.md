# Brand kit 1minpro — Temps maîtrisé

## Positionnement

1minpro est le compagnon de chantier qui transforme une visite encore fraîche en devis structuré, vérifiable et prêt à envoyer. La marque promet une rapidité sous contrôle : le produit prépare, l’artisan confirme.

**Signature :** Le temps court. Le contrôle reste.  
**Promesse :** Une minute. Un devis sous contrôle.  
**Verbes de marque :** photographier, décrire, vérifier, envoyer.

## Logo chronomètre

Le symbole est un chronomètre construit autour du chiffre **1**. La couronne orange indique le départ ; l’aiguille orange matérialise l’action en cours ; le cadran bleu nuit installe la fiabilité. Le 1 reste lisible au centre, même à petite taille.

- Taille minimale numérique : 20 px.
- Zone de protection : un quart du diamètre autour du cadran.
- Utiliser le symbole seul pour l’application et les petits formats.
- Utiliser le wordmark encre sur fond clair et papier sur fond sombre.
- Ne jamais incliner, étirer, ombrer ou ajouter un effet de vitesse.
- L’orange appartient uniquement à la couronne, l’aiguille et aux signaux importants.

## Palette chantier

| Rôle | Nom | Hex | Usage |
|---|---|---:|---|
| Autorité | Bleu nuit | `#102A43` | Titres, navigation, surfaces premium |
| Profondeur | Bleu acier | `#183B56` | Cartes sombres, application |
| Lecture | Papier | `#FBFAF7` | Documents, cartes, texte inversé |
| Matière | Béton clair | `#E8E4DC` | Fond public, séparations larges |
| Action | Bleu outil | `#0F6B78` | Liens, boutons secondaires, focus |
| Action sombre | Bleu clair | `#55C2C7` | États actifs sur bleu nuit |
| Signal | Orange sécurité | `#F47A2A` | CTA principal, vérification, chrono |
| Structure | Acier clair | `#CBD2D6` | Bordures, tableaux, graduations |
| Secondaire | Ardoise | `#5C6B78` | Aides, légendes, métadonnées |

La palette associe les codes de l’outil professionnel, du plan et de la signalétique chantier sans illustrer littéralement le BTP. L’orange reste rare afin de conserver sa force. Les dégradés tech sont exclus.

## Typographie

**Bricolage Grotesque** porte les titres, les chiffres et le nom. **Inter** porte les formulaires, le corps et les données. **DM Mono** est réservé aux minutes, références, mesures et micro-étiquettes.

- Titres : 700–800, interlettrage serré.
- Corps : 400–600, interligne confortable.
- Mesures : capitales brèves en DM Mono.
- Deux familles maximum dans une interface.

## Voix

La voix est directe, rassurante et concrète. Elle montre le prochain geste et distingue ce que 1minpro prépare de ce que l’artisan valide.

À faire : « Prends une photo. Confirme les quantités. Envoie. »  
À éviter : « L’IA voit tout et chiffre sans erreur. »

Les prix de démonstration sont indicatifs. Les taux de TVA sont proposés selon le contexte puis validés par l’utilisateur. Une conformité future n’est jamais revendiquée avant intégration et audit réels.

## Fichiers officiels

- `public/brand/mark.svg` : chronomètre principal.
- `public/brand/wordmark-ink.svg` : signature sur fond clair.
- `public/brand/wordmark-paper.svg` : signature sur fond sombre.
- `public/brand/app-icon.svg` et exports PNG : icônes application.
- `public/brand/social-card.png` : carte sociale 1200 × 630.
- [Philosophie visuelle](./temps-maitrise.md)
- [Planche PNG](./1minpro-brand-board.png)
- [Planche PDF](./1minpro-brand-board.pdf)

Les SVG sont indépendants des polices installées. Tous les exports sont reproductibles avec `python scripts/generate-brand-kit.py`. Les tokens de production vivent dans `src/app/brand.css`.

## Règles d’interface

La grille de base est de 8 px. Le langage d’interface s’inspire d’un dossier de chantier : angles droits ou très légèrement adoucis, cadres cotés, filets techniques, sections numérotées et micro-étiquettes monospace. Les ombres diffuses, halos, dégradés décoratifs et successions de cartes arrondies sont exclus. Le produit reste visible dès le premier écran, y compris dans une synthèse compacte sur mobile. La mise en page doit rester lisible à 320 px et les animations respecter `prefers-reduced-motion`.

Les références au BTP servent la structure plutôt que le décor : repères, mesures, tableaux, papier, béton et signalétique. Une photographie doit montrer un geste réel, une matière ou une mesure ; jamais un portrait publicitaire générique.

### Photographie de référence

`public/brand/chantier-mesure.jpg` montre une professionnelle mesurant un mur en rénovation. Photographie de Kindel Media, téléchargée depuis [Pexels](https://www.pexels.com/photo/construction-worker-measuring-wall-8488020/), indiquée comme libre d’utilisation par la plateforme. Elle est recadrée et légèrement désaturée par CSS, sans modification du fichier source.

Trois invariants ferment toute évolution : chrono reconnaissable, contrôle humain explicite, CTA orange réservé à l’action principale.
