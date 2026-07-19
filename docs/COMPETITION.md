# ⚔️ Concurrence & positionnement — 1minpro

Analyse du marché français devis/facture BTP (recherchée juillet 2026). À
relire avant toute décision produit/pricing. **Le constat central conditionne la
roadmap** : la vitesse du devis IA est commoditisée — le fossé doit venir d'un
angle net, pas de la parité de features.

## Carte du marché

| Concurrent | Users | Prix HT/mois | Devis IA | Facturation | Chantier/Mobile | Profil |
|---|---|---|---|---|---|---|
| **Obat** ⭐ | 21k | 25–109 € | ✅ vocal IA <1 min | ✅ complète (relances, Stripe/PayPal/GoCardless, e-signature, CRM) | ✅ mobile + chantier | Leader tout-en-un |
| **Costructor** 🔥 | 140k | 0 → 12,50/25/50 | ✅ génération IA | ✅ devis→facture | web mobile | Disrupteur freemium |
| **Tolteck** | 30k | 19–25 € | ❌ | ✅ + Factur-X | ✅ app native + **offline** | Simplicité (Saint-Gobain/Point.P) |
| **Batappli** | 5k | 39–119 € | ❌ | ✅ + biblio 80k ouvrages | ✅ app + signature | Mature (Isagri, 25 ans) |
| **INFast** | 12k | 24–40 € | ❌ | ✅ **factures de situation** natives | web | Meilleur rapport prix/facturation |
| **Keobat** | — | 14 €/user | 🟠 photos | 🔴 quasi absente | ✅✅ pointage, Gantt, terrain | Centrale de chantier |
| **Vertuoza** | — | opaque | ✅ vocal 45 s | ✅ | ✅ | Menace IA établie (11 ans) |
| **Devizly** | — | freemium | ✅ 30 s | basique | web | Acquisition agressive |
| **Sage Batigest / EBP** | massif | 31–102 € | ❌ | ✅ + compta native | faible | Incumbents lourds, vulnérables à l'IA |
| Renalto, ChantierFlow, Vulko (Claude), Boby (Cegid), Nexartis+Gemini | — | 22–49 € | ✅ | variable | variable | Vague de challengers IA |

## Constat dur

1. **« Devis IA en 1 min » = table de jeu, pas moat.** Obat (leader) le fait déjà en <1 min ; Vertuoza 45 s, Devizly 30 s, Costructor en freemium.
2. **Le marché a convergé** vers *devis IA + facturation complète + paiement + mobile*. Sur la largeur, 1minpro est en retard (pas de mobile/offline, pas de CRM/chantier, facturation à moitié construite).
3. **Menace n°1 = Costructor** : joue exactement le coup de 1minpro (IA devis), en **freemium illimité**, avec **140k users**.

## Où 1minpro se situe

| Dimension | Statut |
|---|---|
| Devis IA rapide | 🟰 parité (banalisé) |
| Facturation légale (acompte/solde/avoir, numérotation, immuabilité, multi-TVA) | 🟢 solide — mais Obat/INFast aussi |
| **Calibrage sur les prix RÉELS de l'artisan** | 🟢 **angle différenciant** vs biblios statiques |
| **Photo → devis** (vision) | 🟢 peu exploité par les autres (eux font la voix) |
| Mobile natif + offline | 🔴 retard (Obat n'a pas l'offline → brèche) |
| CRM / chantier / pointage / rentabilité | 🔴 absent |
| Traction / notoriété / support humain | 🔴 loin derrière |

## Les 5 leviers (wedges) retenus

1. **« L'IA qui connaît TES prix »** — calibrage sur le catalogue/historique réel, pas un tarif générique. **Verticaliser** (plaquiste d'abord) avant d'élargir.
2. **Photo → devis** comme signature d'entrée (tous font la voix, peu la vision — déjà en démo côté 1minpro).
3. **Freemium d'acquisition** — Costructor (140k) et Devizly le prouvent ; l'essai à 5 devis est trop fermé.
4. **Mobile-first + offline** — attaque la faiblesse du leader (Obat n'a pas l'offline).
5. **Conformité démontrée, sans surpromesse** — distinguer les PDF et règles déjà livrés du flux structuré via plateforme agréée. Pour les TPE et micro-entreprises, l’obligation d’émission débute le 1er septembre 2027 ; 1minpro ne revendique ce flux qu’après intégration et vérification.

## Ligne stratégique

> Ne pas courir après la parité avec Obat (20 ans, 110 personnes, suite complète).
> **Choisir un wedge et être #1 dessus** : *« le devis IA calibré sur TES prix, depuis une photo, signé et payé — pour LE plaquiste »*, puis élargir métier par métier.

**Menaces à surveiller** : Costructor (freemium IA), Obat (mètre-étalon), Vertuoza (IA établie).

## Sources
[Obat devis vocal IA](https://www.obat.fr/devis-factures/devis-vocal-ia/) · [Obat tarifs](https://www.obat.fr/tarifs/) · [Costructor tarifs](https://costructor.co/tarifs/) · [Tolteck](https://www.tolteck.com/) · [INFast tarifs](https://intia.fr/fr/tarifs/) · [Batappli tarifs](https://www.batappli.fr/tarifs) · [Keobat tarif](https://www.keobat.fr/tarif/) · [Vertuoza IA](https://www.vertuoza.com/fr-fr/fonctionnalites/lintelligence-artificielle-ia) · [Devizly 30 s](https://devizly.fr/generateur-devis-ia) · [Calendrier officiel de la facturation électronique](https://www.economie.gouv.fr/tout-savoir-sur-la-facturation-electronique-pour-les-entreprises) · [Comparatif 14 solutions](https://www.vox-bati.com/blog/comparatif-logiciel-devis-artisan-batiment)
