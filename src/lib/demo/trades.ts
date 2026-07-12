// Catalogue de démonstration — 9 métiers du BTP.
// Prix indicatifs marché France métropolitaine 2025 (fourniture + pose, HT).
// Sert au moteur de devis déterministe (src/lib/demo/generator.ts) : la démo
// fonctionne sans clé API et sans réseau. Aucune dépendance à env.ts / Supabase.

import type { LigneDevis } from "@/types/devis";

export type Unite = LigneDevis["unite"]; // "m²" | "ml" | "u" | "forfait" | "h" | "m³" | "kg"

export interface CatalogueItem {
  /** Référence interne courte (affichée dans le devis). */
  ref: string;
  /** Intitulé professionnel de la ligne. */
  designation: string;
  unite: Unite;
  /** Prix unitaire HT (fourniture + pose), €. */
  prix_ht: number;
  /** Mots-clés (sans accent, minuscule) déclenchant la sélection de la ligne. */
  keywords: string[];
  /** La quantité suit la surface détectée (m²) avec coefficient de perte. */
  surfacique?: boolean;
  /** Quantité par défaut si non surfacique et aucun nombre détecté. */
  defautQuantite?: number;
  /** Prestation d'amélioration énergétique → TVA 5,5 % sur logement existant. */
  energetique?: boolean;
  /** Ligne de dépose : incluse si le chantier évoque un remplacement/rénovation. */
  depose?: boolean;
  /** Ligne « ancre » incluse à défaut de correspondance précise. */
  base?: boolean;
}

export interface Trade {
  id: string;
  label: string;
  icon: string;
  /** Couleur d'accent (hex) pour l'UI. */
  color: string;
  /** Fond clair d'accent (hex). */
  soft: string;
  /** Phrase d'accroche métier. */
  pitch: string;
  /** Raison sociale par défaut (préremplie, modifiable par l'artisan). */
  defautEntreprise: string;
  /** Exemples de chantiers (puces cliquables). */
  examples: string[];
  /** Unité dominante du métier. */
  unitDefault: Unite;
  catalogue: CatalogueItem[];
}

// ── 1. Plombier ────────────────────────────────────────────────────────────────
const plombier: Trade = {
  id: "plombier",
  label: "Plombier",
  icon: "🚿",
  color: "#0284c7",
  soft: "#e0f2fe",
  pitch: "Sanitaire, alimentation, évacuation, dépannage",
  defautEntreprise: "Plomberie Martin",
  unitDefault: "u",
  examples: [
    "Rénovation complète d'une salle de bain de 6 m² : dépose de l'ancienne baignoire, pose d'une douche à l'italienne, WC suspendu et meuble vasque.",
    "Remplacement d'un chauffe-eau électrique 200L et reprise des arrivées d'eau dans un appartement.",
    "Recherche et réparation d'une fuite sous évier + remplacement du mitigeur de cuisine.",
  ],
  catalogue: [
    { ref: "PL-DEP", designation: "Dépose et évacuation de l'ancienne installation sanitaire", unite: "forfait", prix_ht: 180, keywords: ["depose", "remplace", "ancien", "renov", "demolir"], depose: true, defautQuantite: 1 },
    { ref: "PL-DIT", designation: "Fourniture et pose d'une douche à l'italienne (receveur extra-plat + étanchéité)", unite: "u", prix_ht: 1180, keywords: ["douche", "italienne", "receveur"], defautQuantite: 1 },
    { ref: "PL-MIT", designation: "Fourniture et pose mitigeur thermostatique", unite: "u", prix_ht: 240, keywords: ["mitigeur", "robinet", "thermostatique", "robinetterie"], defautQuantite: 1 },
    { ref: "PL-WC", designation: "Fourniture et pose WC suspendu avec bâti-support", unite: "u", prix_ht: 650, keywords: ["wc", "toilette", "suspendu", "sanitaire"], defautQuantite: 1 },
    { ref: "PL-VAS", designation: "Fourniture et pose meuble vasque + robinetterie", unite: "u", prix_ht: 520, keywords: ["vasque", "lavabo", "meuble", "evier"], defautQuantite: 1 },
    { ref: "PL-BAI", designation: "Fourniture et pose baignoire acrylique + tablier", unite: "u", prix_ht: 740, keywords: ["baignoire", "bain"], defautQuantite: 1 },
    { ref: "PL-CE", designation: "Fourniture et pose chauffe-eau électrique 200 L", unite: "u", prix_ht: 890, keywords: ["chauffe-eau", "chauffe eau", "ballon", "cumulus"], defautQuantite: 1 },
    { ref: "PL-RES", designation: "Création réseau alimentation + évacuation (PER / PVC)", unite: "ml", prix_ht: 95, keywords: ["alimentation", "evacuation", "reseau", "tuyau", "canalisation"], defautQuantite: 6 },
    { ref: "PL-FUI", designation: "Recherche de fuite et réparation", unite: "forfait", prix_ht: 320, keywords: ["fuite", "depannage", "reparation"], defautQuantite: 1 },
    { ref: "PL-MO", designation: "Main d'œuvre plomberie", unite: "h", prix_ht: 55, keywords: ["pose", "installation", "raccordement"], base: true, defautQuantite: 8 },
  ],
};

// ── 2. Électricien ──────────────────────────────────────────────────────────────
const electricien: Trade = {
  id: "electricien",
  label: "Électricien",
  icon: "⚡",
  color: "#d97706",
  soft: "#fef3c7",
  pitch: "Mise aux normes, tableaux, points lumineux, bornes IRVE",
  defautEntreprise: "Élec Pro Services",
  unitDefault: "u",
  examples: [
    "Mise aux normes complète du tableau électrique d'un appartement de 70 m² (NF C 15-100) avec remplacement de 10 prises et 6 points lumineux.",
    "Installation électrique d'une cuisine neuve : 8 prises, 2 circuits dédiés, éclairage sous meuble.",
    "Pose d'une borne de recharge 7 kW pour véhicule électrique dans un garage.",
  ],
  catalogue: [
    { ref: "EL-DEP", designation: "Dépose ancienne installation et mise en sécurité", unite: "forfait", prix_ht: 220, keywords: ["depose", "remplace", "ancien", "renov", "vetuste"], depose: true, defautQuantite: 1 },
    { ref: "EL-TAB", designation: "Mise aux normes tableau électrique (NF C 15-100)", unite: "forfait", prix_ht: 1450, keywords: ["tableau", "norme", "nfc", "15-100", "disjoncteur", "securite"], defautQuantite: 1 },
    { ref: "EL-PRI", designation: "Fourniture et pose prise 16 A encastrée", unite: "u", prix_ht: 75, keywords: ["prise", "16a"], defautQuantite: 6 },
    { ref: "EL-LUM", designation: "Fourniture et pose point lumineux (boîte DCL)", unite: "u", prix_ht: 95, keywords: ["lumineux", "luminaire", "eclairage", "spot", "lumiere", "point"], defautQuantite: 5 },
    { ref: "EL-INT", designation: "Fourniture et pose interrupteur / va-et-vient", unite: "u", prix_ht: 65, keywords: ["interrupteur", "va-et-vient", "va et vient", "commande"], defautQuantite: 4 },
    { ref: "EL-LIG", designation: "Tirage de ligne + gaine ICTA encastrée", unite: "ml", prix_ht: 38, keywords: ["ligne", "circuit", "cable", "gaine", "icta", "tirage"], defautQuantite: 20 },
    { ref: "EL-DIV", designation: "Fourniture et pose tableau divisionnaire", unite: "u", prix_ht: 420, keywords: ["divisionnaire", "secondaire"], defautQuantite: 1 },
    { ref: "EL-VMC", designation: "Fourniture et pose VMC simple flux", unite: "u", prix_ht: 680, keywords: ["vmc", "ventilation"], defautQuantite: 1 },
    { ref: "EL-IRVE", designation: "Fourniture et pose borne de recharge IRVE 7 kW", unite: "u", prix_ht: 1200, keywords: ["borne", "irve", "recharge", "vehicule", "voiture", "wallbox"], defautQuantite: 1 },
    { ref: "EL-MO", designation: "Main d'œuvre électricité", unite: "h", prix_ht: 50, keywords: ["pose", "installation", "raccordement"], base: true, defautQuantite: 8 },
  ],
};

// ── 3. Peintre ──────────────────────────────────────────────────────────────────
const peintre: Trade = {
  id: "peintre",
  label: "Peintre",
  icon: "🎨",
  color: "#7c3aed",
  soft: "#ede9fe",
  pitch: "Préparation, peinture murs & plafonds, boiseries, revêtements",
  defautEntreprise: "Atelier Peinture & Déco",
  unitDefault: "m²",
  examples: [
    "Remise en peinture d'un appartement de 60 m² : murs et plafonds, 2 couches, préparation des supports incluse.",
    "Peinture d'une chambre de 12 m² avec rebouchage des trous, ponçage et peinture des boiseries.",
    "Pose de toile de verre et mise en peinture d'un séjour de 30 m² aux murs abîmés.",
  ],
  catalogue: [
    { ref: "PE-PRO", designation: "Protection des sols, mobilier et menuiseries", unite: "forfait", prix_ht: 120, keywords: ["protection", "bache", "preparation"], base: true, defautQuantite: 1 },
    { ref: "PE-PREP", designation: "Préparation des supports (rebouchage, ponçage, dépoussiérage)", unite: "m²", prix_ht: 12, keywords: ["preparation", "rebouchage", "poncage", "trou", "fissure", "abime", "support"], surfacique: true, base: true },
    { ref: "PE-SC", designation: "Application d'une sous-couche d'accrochage", unite: "m²", prix_ht: 6, keywords: ["sous-couche", "souscouche", "primaire", "accrochage", "impression"], surfacique: true },
    { ref: "PE-MUR", designation: "Peinture murs 2 couches (acrylique mat)", unite: "m²", prix_ht: 28, keywords: ["mur", "peinture", "couche", "piece", "chambre", "sejour", "salon"], surfacique: true, base: true },
    { ref: "PE-PLA", designation: "Peinture plafond 2 couches", unite: "m²", prix_ht: 32, keywords: ["plafond"], surfacique: true },
    { ref: "PE-BOI", designation: "Peinture boiseries / portes (laque)", unite: "u", prix_ht: 85, keywords: ["boiserie", "porte", "menuiserie", "laque", "plinthe", "fenetre"], defautQuantite: 2 },
    { ref: "PE-TDV", designation: "Pose toile de verre + mise en peinture", unite: "m²", prix_ht: 38, keywords: ["toile de verre", "toile", "fibre", "intisse"], surfacique: true },
    { ref: "PE-RAT", designation: "Ratissage complet des murs (finition lisse)", unite: "m²", prix_ht: 22, keywords: ["ratissage", "enduit", "lissage", "finition lisse"], surfacique: true },
  ],
};

// ── 4. Maçon ────────────────────────────────────────────────────────────────────
const macon: Trade = {
  id: "macon",
  label: "Maçon",
  icon: "🧱",
  color: "#b45309",
  soft: "#fef3c7",
  pitch: "Murs porteurs, dalles, chapes, ouvertures, façades",
  defautEntreprise: "Maçonnerie Générale BTP",
  unitDefault: "m²",
  examples: [
    "Ouverture d'un mur porteur de 3 m entre la cuisine et le séjour avec pose d'un IPN.",
    "Création d'une dalle béton de 25 m² pour une extension de plain-pied.",
    "Montage d'un mur en parpaing de 15 m² et réalisation d'une chape de 20 m².",
  ],
  catalogue: [
    { ref: "MA-DEM", designation: "Démolition et évacuation des gravats", unite: "m²", prix_ht: 38, keywords: ["demolition", "demolir", "depose", "cloison", "casser", "abattre"], surfacique: true, depose: true },
    { ref: "MA-MP", designation: "Ouverture de mur porteur + pose IPN + reprise de charge", unite: "forfait", prix_ht: 2800, keywords: ["mur porteur", "porteur", "ipn", "ouverture", "poutre"], defautQuantite: 1 },
    { ref: "MA-OUV", designation: "Création d'ouverture en mur non porteur (linteau inclus)", unite: "u", prix_ht: 650, keywords: ["ouverture", "passage", "porte", "fenetre", "linteau"], defautQuantite: 1 },
    { ref: "MA-PAR", designation: "Montage mur en parpaing (bloc béton 20)", unite: "m²", prix_ht: 95, keywords: ["parpaing", "mur", "bloc", "agglo", "monter"], surfacique: true, base: true },
    { ref: "MA-CHA", designation: "Réalisation chape de mortier traditionnelle", unite: "m²", prix_ht: 45, keywords: ["chape", "ravoirage", "mortier"], surfacique: true },
    { ref: "MA-DAL", designation: "Dalle béton armé sur hérisson (terrassement léger inclus)", unite: "m²", prix_ht: 85, keywords: ["dalle", "beton", "extension", "plain-pied", "terrasse", "sol"], surfacique: true },
    { ref: "MA-FAC", designation: "Enduit de façade monocouche", unite: "m²", prix_ht: 48, keywords: ["facade", "enduit", "crepi", "ravalement"], surfacique: true },
    { ref: "MA-FON", designation: "Fondation semelle filante", unite: "ml", prix_ht: 140, keywords: ["fondation", "semelle", "fouille"], defautQuantite: 8 },
    { ref: "MA-MO", designation: "Main d'œuvre maçonnerie", unite: "h", prix_ht: 48, keywords: ["pose", "construction", "realisation"], base: true, defautQuantite: 10 },
  ],
};

// ── 5. Menuisier ────────────────────────────────────────────────────────────────
const menuisier: Trade = {
  id: "menuisier",
  label: "Menuisier",
  icon: "🪟",
  color: "#0f766e",
  soft: "#ccfbf1",
  pitch: "Fenêtres, portes, placards, parquet, volets",
  defautEntreprise: "Menuiserie du Centre",
  unitDefault: "u",
  examples: [
    "Remplacement de 4 fenêtres PVC double vitrage et d'une porte-fenêtre dans une maison.",
    "Fourniture et pose d'un placard sur mesure de 3 ml dans une chambre.",
    "Pose de parquet contrecollé chêne sur 35 m² avec plinthes.",
  ],
  catalogue: [
    { ref: "ME-DEP", designation: "Dépose des anciennes menuiseries et évacuation", unite: "u", prix_ht: 90, keywords: ["depose", "remplace", "ancien", "renov"], depose: true, defautQuantite: 1 },
    { ref: "ME-FEN", designation: "Fourniture et pose fenêtre PVC double vitrage", unite: "u", prix_ht: 680, keywords: ["fenetre", "vitrage", "chassis"], energetique: true, defautQuantite: 1 },
    { ref: "ME-PF", designation: "Fourniture et pose porte-fenêtre PVC double vitrage", unite: "u", prix_ht: 950, keywords: ["porte-fenetre", "porte fenetre", "baie"], energetique: true, defautQuantite: 1 },
    { ref: "ME-PE", designation: "Fourniture et pose porte d'entrée", unite: "u", prix_ht: 1450, keywords: ["porte d'entree", "entree", "porte exterieure"], defautQuantite: 1 },
    { ref: "ME-PI", designation: "Fourniture et pose porte intérieure (bloc-porte)", unite: "u", prix_ht: 320, keywords: ["porte interieure", "porte", "bloc-porte"], defautQuantite: 1 },
    { ref: "ME-PLA", designation: "Fourniture et pose placard / dressing sur mesure", unite: "ml", prix_ht: 480, keywords: ["placard", "dressing", "rangement", "armoire"], defautQuantite: 2 },
    { ref: "ME-PAR", designation: "Fourniture et pose parquet contrecollé + sous-couche", unite: "m²", prix_ht: 65, keywords: ["parquet", "sol", "plancher", "lame"], surfacique: true },
    { ref: "ME-VOL", designation: "Fourniture et pose volet roulant", unite: "u", prix_ht: 540, keywords: ["volet", "roulant", "store"], defautQuantite: 1 },
    { ref: "ME-PLI", designation: "Pose plinthes assorties", unite: "ml", prix_ht: 18, keywords: ["plinthe"], defautQuantite: 12 },
    { ref: "ME-MO", designation: "Main d'œuvre menuiserie", unite: "h", prix_ht: 52, keywords: ["pose", "installation"], base: true, defautQuantite: 6 },
  ],
};

// ── 6. Carreleur ────────────────────────────────────────────────────────────────
const carreleur: Trade = {
  id: "carreleur",
  label: "Carreleur",
  icon: "🔲",
  color: "#475569",
  soft: "#e2e8f0",
  pitch: "Carrelage sol & mur, faïence, ragréage, étanchéité",
  defautEntreprise: "Carrelage & Faïence Pro",
  unitDefault: "m²",
  examples: [
    "Pose de carrelage grès cérame sur 30 m² dans un séjour avec ragréage du sol.",
    "Réfection complète d'une salle de bain : dépose de l'ancien carrelage, faïence murale 15 m² et carrelage sol 6 m².",
    "Pose de faïence murale dans une cuisine, 12 m², avec joints et finitions.",
  ],
  catalogue: [
    { ref: "CA-DEP", designation: "Dépose de l'ancien carrelage et évacuation", unite: "m²", prix_ht: 22, keywords: ["depose", "ancien", "remplace", "renov", "refection"], surfacique: true, depose: true },
    { ref: "CA-RAG", designation: "Ragréage autolissant du sol", unite: "m²", prix_ht: 18, keywords: ["ragreage", "autolissant", "preparation", "sol"], surfacique: true },
    { ref: "CA-ETA", designation: "Étanchéité sous carrelage (SPEC, zone douche)", unite: "m²", prix_ht: 42, keywords: ["etancheite", "spec", "douche", "salle de bain", "humidite"], surfacique: true },
    { ref: "CA-SOL", designation: "Fourniture et pose carrelage sol (grès cérame)", unite: "m²", prix_ht: 65, keywords: ["carrelage", "sol", "gres", "cerame", "carreau"], surfacique: true, base: true },
    { ref: "CA-FAI", designation: "Fourniture et pose faïence murale", unite: "m²", prix_ht: 58, keywords: ["faience", "mur", "mural", "credence"], surfacique: true },
    { ref: "CA-PLI", designation: "Pose plinthes carrelage assorties", unite: "ml", prix_ht: 16, keywords: ["plinthe"], defautQuantite: 12 },
    { ref: "CA-JOI", designation: "Réalisation des joints et finitions", unite: "m²", prix_ht: 12, keywords: ["joint", "finition"], surfacique: true, base: true },
    { ref: "CA-MO", designation: "Main d'œuvre carrelage", unite: "h", prix_ht: 45, keywords: ["pose", "realisation"], base: true, defautQuantite: 6 },
  ],
};

// ── 7. Couvreur ─────────────────────────────────────────────────────────────────
const couvreur: Trade = {
  id: "couvreur",
  label: "Couvreur",
  icon: "🏠",
  color: "#9f1239",
  soft: "#ffe4e6",
  pitch: "Toiture, tuiles, zinguerie, étanchéité, fenêtres de toit",
  defautEntreprise: "Toiture & Zinguerie",
  unitDefault: "m²",
  examples: [
    "Réfection complète d'une toiture de 80 m² : dépose des tuiles, pose d'un écran sous-toiture et tuiles mécaniques neuves.",
    "Remplacement des gouttières en zinc sur 18 ml et réfection du faîtage.",
    "Pose de 2 fenêtres de toit Velux et traitement hydrofuge de la couverture.",
  ],
  catalogue: [
    { ref: "CO-DEP", designation: "Dépose de la couverture existante et évacuation", unite: "m²", prix_ht: 28, keywords: ["depose", "ancien", "remplace", "refection", "renov"], surfacique: true, depose: true },
    { ref: "CO-EST", designation: "Fourniture et pose écran sous-toiture HPV", unite: "m²", prix_ht: 14, keywords: ["ecran", "sous-toiture", "sous toiture", "hpv", "pare-pluie"], surfacique: true, base: true },
    { ref: "CO-LIT", designation: "Remplacement liteaux / volige", unite: "m²", prix_ht: 22, keywords: ["liteau", "volige", "litelage", "charpente"], surfacique: true },
    { ref: "CO-TUI", designation: "Fourniture et pose tuiles mécaniques", unite: "m²", prix_ht: 75, keywords: ["tuile", "couverture", "toiture", "toit", "ardoise"], surfacique: true, base: true },
    { ref: "CO-GOU", designation: "Fourniture et pose gouttières zinc", unite: "ml", prix_ht: 55, keywords: ["gouttiere", "zinguerie", "zinc", "cheneau", "descente"], defautQuantite: 12 },
    { ref: "CO-FAI", designation: "Réfection du faîtage (scellement / closoir ventilé)", unite: "ml", prix_ht: 48, keywords: ["faitage", "faite", "aretier"], defautQuantite: 8 },
    { ref: "CO-HYD", designation: "Traitement hydrofuge de la couverture", unite: "m²", prix_ht: 18, keywords: ["hydrofuge", "demoussage", "nettoyage", "traitement"], surfacique: true },
    { ref: "CO-VEL", designation: "Fourniture et pose fenêtre de toit (Velux)", unite: "u", prix_ht: 850, keywords: ["velux", "fenetre de toit", "chassis de toit", "lucarne"], defautQuantite: 1 },
    { ref: "CO-MO", designation: "Main d'œuvre couverture", unite: "h", prix_ht: 50, keywords: ["pose", "realisation"], base: true, defautQuantite: 8 },
  ],
};

// ── 8. Chauffagiste ─────────────────────────────────────────────────────────────
const chauffagiste: Trade = {
  id: "chauffagiste",
  label: "Chauffagiste",
  icon: "🔥",
  color: "#dc2626",
  soft: "#fee2e2",
  pitch: "Chaudières, PAC, radiateurs, plancher chauffant",
  defautEntreprise: "Chauffage & Énergie",
  unitDefault: "u",
  examples: [
    "Remplacement d'une vieille chaudière fioul par une pompe à chaleur air/eau dans une maison de 110 m².",
    "Installation d'une chaudière gaz à condensation et remplacement de 6 radiateurs.",
    "Pose d'un plancher chauffant hydraulique sur 45 m² au rez-de-chaussée.",
  ],
  catalogue: [
    { ref: "CH-DEP", designation: "Dépose ancienne chaudière + évacuation (déchets dangereux)", unite: "forfait", prix_ht: 280, keywords: ["depose", "ancien", "remplace", "vieille", "fioul", "renov"], depose: true, defautQuantite: 1 },
    { ref: "CH-PAC", designation: "Fourniture et pose pompe à chaleur air/eau", unite: "u", prix_ht: 9500, keywords: ["pompe a chaleur", "pac", "air/eau", "air eau", "aerothermie"], energetique: true, defautQuantite: 1 },
    { ref: "CH-GAZ", designation: "Fourniture et pose chaudière gaz à condensation", unite: "u", prix_ht: 3800, keywords: ["chaudiere", "gaz", "condensation"], energetique: true, defautQuantite: 1 },
    { ref: "CH-RAD", designation: "Fourniture et pose radiateur acier", unite: "u", prix_ht: 420, keywords: ["radiateur", "chauffage"], defautQuantite: 5 },
    { ref: "CH-PCH", designation: "Fourniture et pose plancher chauffant hydraulique", unite: "m²", prix_ht: 75, keywords: ["plancher chauffant", "plancher", "sol chauffant"], surfacique: true, energetique: true },
    { ref: "CH-DES", designation: "Désembouage du circuit de chauffage", unite: "forfait", prix_ht: 450, keywords: ["desembouage", "embouage", "circuit", "rincage"], defautQuantite: 1 },
    { ref: "CH-THE", designation: "Fourniture et pose thermostat connecté", unite: "u", prix_ht: 280, keywords: ["thermostat", "regulation", "connecte", "sonde"], defautQuantite: 1 },
    { ref: "CH-MES", designation: "Mise en service, réglage et essais", unite: "forfait", prix_ht: 190, keywords: ["mise en service", "reglage", "essai", "demarrage"], base: true, defautQuantite: 1 },
    { ref: "CH-MO", designation: "Main d'œuvre chauffage / plomberie", unite: "h", prix_ht: 55, keywords: ["pose", "installation", "raccordement"], base: true, defautQuantite: 8 },
  ],
};

// ── 9. Plaquiste ────────────────────────────────────────────────────────────────
const plaquiste: Trade = {
  id: "plaquiste",
  label: "Plaquiste",
  icon: "🧰",
  color: "#1d4ed8",
  soft: "#dbeafe",
  pitch: "Cloisons, doublages, faux plafonds, isolation",
  defautEntreprise: "Plâtrerie Sèche & Isolation",
  unitDefault: "m²",
  examples: [
    "Création de 2 cloisons et d'un faux plafond dans un séjour de 25 m², finition prête à peindre.",
    "Doublage isolant des murs d'un salon de 30 m² avec laine de verre pour améliorer le confort thermique.",
    "Isolation des combles perdus (laine soufflée) sur 60 m² et pose d'une trappe de visite.",
  ],
  catalogue: [
    { ref: "PQ-DEP", designation: "Dépose ancienne cloison / plafond et évacuation", unite: "m²", prix_ht: 24, keywords: ["depose", "ancien", "remplace", "demolir", "renov"], surfacique: true, depose: true },
    { ref: "PQ-CLO", designation: "Fourniture et pose cloison distributive (ossature 72/48 + BA13)", unite: "m²", prix_ht: 52, keywords: ["cloison", "separation", "mur"], surfacique: true, base: true },
    { ref: "PQ-DOU", designation: "Fourniture et pose doublage isolant (laine de verre + BA13)", unite: "m²", prix_ht: 48, keywords: ["doublage", "isolation", "isolant", "laine de verre", "thermique", "phonique"], surfacique: true, energetique: true },
    { ref: "PQ-FP", designation: "Réalisation faux plafond sur ossature métallique", unite: "m²", prix_ht: 55, keywords: ["faux plafond", "plafond suspendu", "plafond"], surfacique: true },
    { ref: "PQ-BA", designation: "Fourniture et pose placo BA13 sur ossature", unite: "m²", prix_ht: 42, keywords: ["placo", "ba13", "plaque", "platre"], surfacique: true, base: true },
    { ref: "PQ-BAN", designation: "Bandes, enduit et ponçage (finition prête à peindre)", unite: "m²", prix_ht: 14, keywords: ["bande", "enduit", "finition", "joint", "pret a peindre"], surfacique: true, base: true },
    { ref: "PQ-COM", designation: "Isolation combles perdus (laine soufflée)", unite: "m²", prix_ht: 32, keywords: ["comble", "soufflee", "isolation", "perdu"], surfacique: true, energetique: true },
    { ref: "PQ-GAI", designation: "Création gaine technique", unite: "ml", prix_ht: 38, keywords: ["gaine", "coffrage", "habillage"], defautQuantite: 3 },
    { ref: "PQ-TRA", designation: "Fourniture et pose trappe de visite", unite: "u", prix_ht: 95, keywords: ["trappe", "visite"], defautQuantite: 1 },
  ],
};

export const TRADES: Trade[] = [
  plombier,
  electricien,
  peintre,
  macon,
  menuisier,
  carreleur,
  couvreur,
  chauffagiste,
  plaquiste,
];

export function getTrade(id: string): Trade | undefined {
  return TRADES.find((t) => t.id === id);
}
