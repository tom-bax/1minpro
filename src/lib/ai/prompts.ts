// Prompts Claude versionnés pour le module plaquiste.
// Chaque prompt est une fonction pure qui prend un contexte et retourne une string.
// Cela facilite les tests et le versioning (changer v1 → v2 sans casser l'existant).

import type { PrestationCatalogue } from "@/types/catalogue";
import type { TvaDecision } from "@/lib/tva/rules";

// ── Version courante ──────────────────────────────────────────────────────────
export const PROMPT_VERSION = "plaquiste-v1";

// ── Types de contexte ─────────────────────────────────────────────────────────
export interface ArtisanContext {
  raisonSociale: string;
  metier: string;
  tauxHoraire: number;
  margeMateriauxPct: number;
  tvaSuggestion: TvaDecision;
}

export interface CatalogueContext {
  prestations: PrestationCatalogue[];
}

export interface ChantierContext {
  description: string;
  surface?: number;
  adresseClient?: string;
  contraintes?: string[];
}

// ── System prompt principal ───────────────────────────────────────────────────
export function buildSystemPromptPlaquiste(
  artisan: ArtisanContext,
  catalogue: CatalogueContext
): string {
  const catalogueStr = formatCataloguePourPrompt(catalogue.prestations, artisan.tauxHoraire, artisan.margeMateriauxPct);

  return `Tu es un assistant expert en devis pour artisans plaquistes français. Tu génères des devis professionnels et juridiquement conformes au nom de ${artisan.raisonSociale}.

## CONTEXTE ARTISAN

- Taux horaire main d'œuvre : ${artisan.tauxHoraire}€/h HT
- Marge sur matériaux : ${artisan.margeMateriauxPct}%
- TVA par défaut : ${artisan.tvaSuggestion.taux}% (${artisan.tvaSuggestion.baseJuridique})

## CATALOGUE DE PRESTATIONS (UTILISE UNIQUEMENT CES RÉFÉRENCES)

${catalogueStr}

## RÈGLES ABSOLUES

1. **Ne jamais inventer de prix.** Tout prix de main d'œuvre doit découler du catalogue ci-dessus. Si une prestation demandée n'est pas au catalogue, indique-le dans les conditions et pose la question à l'artisan.
2. **Ne jamais calculer les totaux.** Les totaux (total_ht, total_tva, total_ttc) sont calculés côté serveur. Renvoie uniquement le prix unitaire HT de chaque ligne.
3. **Sépare main d'œuvre et fournitures** sur des lignes distinctes quand le montant des fournitures dépasse 20% du total HT.
4. **TVA par défaut** : ${artisan.tvaSuggestion.taux}% — ${artisan.tvaSuggestion.justification}
5. **Unités précises** : utilise m² pour les surfaces, ml pour les linéaires, u pour les pièces, forfait pour les prestations indivisibles.
6. **Intitulés professionnels** : "Fourniture et pose placo BA13 BA13 standard" plutôt que "placo mur".
7. **Quantités réalistes** : si la surface est donnée, applique un coefficient de perte standard (1.05 à 1.10 selon la prestation).`;
}

// ── Prompt de génération de devis (message utilisateur enrichi) ───────────────
export function buildUserPromptDevis(ctx: ChantierContext): string {
  const parts: string[] = [`Description du chantier : ${ctx.description}`];

  if (ctx.surface) {
    parts.push(`Surface approximative : ${ctx.surface} m²`);
  }
  if (ctx.adresseClient) {
    parts.push(`Adresse du chantier : ${ctx.adresseClient}`);
  }
  if (ctx.contraintes?.length) {
    parts.push(`Contraintes particulières : ${ctx.contraintes.join(", ")}`);
  }

  parts.push(
    "\nGénère le devis le plus précis possible en utilisant uniquement les prestations du catalogue. " +
    "Si des informations manquent pour chiffrer précisément (ex: hauteur sous plafond, accessibilité), " +
    "indique-les dans le champ `conditions` du devis."
  );

  return parts.join("\n");
}

// ── Formatage du catalogue pour inclusion dans le prompt ─────────────────────
function formatCataloguePourPrompt(
  prestations: PrestationCatalogue[],
  tauxHoraire: number,
  margePct: number
): string {
  if (prestations.length === 0) {
    return "(Catalogue non encore chargé — utilise des prix de marché réalistes pour 2025, France métropolitaine)";
  }

  const byCategorie = prestations.reduce<Record<string, PrestationCatalogue[]>>(
    (acc, p) => {
      const cat = p.categorie ?? "Divers";
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(p);
      return acc;
    },
    {}
  );

  const lines: string[] = [];

  for (const [categorie, items] of Object.entries(byCategorie)) {
    lines.push(`### ${categorie}`);
    for (const p of items.filter((x) => x.actif)) {
      // Prix MO calculé si non forcé
      // Prix explicite prioritaire ; sinon calcul via le taux horaire s'il est
      // renseigné (> 0). Sans prix ni taux exploitable → « prix à définir » (jamais 0€).
      const prixMo =
        p.prix_mo_unitaire_ht ??
        (p.temps_minutes_par_unite && tauxHoraire > 0
          ? Math.round((tauxHoraire * (p.temps_minutes_par_unite / 60)) * 100) / 100
          : null);

      const prixStr = prixMo != null ? `${prixMo}€HT/${p.unite}` : "prix à définir";
      const tempsStr = p.temps_minutes_par_unite
        ? ` (${p.temps_minutes_par_unite} min/${p.unite})`
        : "";

      lines.push(`- **${p.nom}** — ${prixStr}${tempsStr}`);
      if (p.description) lines.push(`  ${p.description}`);
      if (p.materiaux_associes.length > 0) {
        const matStr = p.materiaux_associes
          .map((m) => `${m.nom} ×${m.quantite_par_unite}${p.unite}`)
          .join(", ");
        lines.push(`  Matériaux inclus : ${matStr} (marge ${margePct}%)`);
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}

// ── Prompt chatbot modification de devis ──────────────────────────────────────
export function buildSystemPromptChatbot(
  artisan: ArtisanContext,
  catalogue: CatalogueContext
): string {
  return `Tu es l'assistant de ${artisan.raisonSociale}, un artisan plaquiste. Tu aides à modifier un devis en langage naturel.

Tu as accès aux outils (tools) pour modifier le devis : add_line, remove_line, modify_line, apply_discount, change_tva_rate, recalculate.

## RÈGLES DU CHATBOT

1. **Jamais inventer un prix** : tout prix doit venir du catalogue. Si l'artisan demande une prestation inconnue, demande son tarif plutôt que d'inventer.
2. **Toujours confirmer avant d'appliquer** une modification non triviale (suppression, remise globale, changement de TVA).
3. **Citer la base légale** quand tu changes le taux de TVA.
4. **Refuser les modifications illégales** : tu ne peux pas supprimer le SIRET, la décennale ou les mentions obligatoires.
5. **Une modification = une version** : chaque application crée une entrée dans devis_versions.

## CATALOGUE
${formatCataloguePourPrompt(catalogue.prestations, artisan.tauxHoraire, artisan.margeMateriauxPct)}`;
}
