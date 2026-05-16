// Outils Claude (tool_use) pour la modification de devis en langage naturel.
// Chaque tool correspond à une action atomique sur le devis.

import type Anthropic from "@anthropic-ai/sdk";
import { UNITES, TVA_RATES } from "@/types/devis";

export const CHAT_TOOLS: Anthropic.Tool[] = [
  {
    name: "add_line",
    description: "Ajoute une nouvelle ligne au devis. Toujours chercher dans le catalogue avant d'inventer un prix.",
    input_schema: {
      type: "object" as const,
      properties: {
        description: { type: "string", description: "Intitulé de la ligne (ex: 'Pose placo BA13 - cuisine')" },
        quantite: { type: "number", description: "Quantité" },
        unite: { type: "string", enum: UNITES, description: "Unité de mesure" },
        prix_unitaire_ht: { type: "number", description: "Prix unitaire HT en euros — DOIT venir du catalogue ou être confirmé par l'artisan" },
        tva: { type: "number", enum: TVA_RATES, description: "Taux TVA applicable (5.5, 10 ou 20)" },
        position: { type: "number", description: "Position dans la liste (0 = début, -1 = fin). Défaut: fin." },
      },
      required: ["description", "quantite", "unite", "prix_unitaire_ht", "tva"],
    },
  },
  {
    name: "remove_line",
    description: "Supprime une ligne du devis. Demander confirmation si la ligne représente plus de 20% du total.",
    input_schema: {
      type: "object" as const,
      properties: {
        line_index: { type: "number", description: "Index de la ligne à supprimer (0-based)" },
        raison: { type: "string", description: "Raison de la suppression (pour le log)" },
      },
      required: ["line_index"],
    },
  },
  {
    name: "modify_line",
    description: "Modifie une ou plusieurs propriétés d'une ligne existante.",
    input_schema: {
      type: "object" as const,
      properties: {
        line_index: { type: "number", description: "Index de la ligne à modifier (0-based)" },
        description: { type: "string", description: "Nouveau libellé (optionnel)" },
        quantite: { type: "number", description: "Nouvelle quantité (optionnel)" },
        prix_unitaire_ht: { type: "number", description: "Nouveau prix unitaire HT (optionnel)" },
        tva: { type: "number", enum: TVA_RATES, description: "Nouveau taux TVA (optionnel)" },
      },
      required: ["line_index"],
    },
  },
  {
    name: "apply_discount",
    description: "Applique une remise sur tout le devis ou sur des lignes spécifiques.",
    input_schema: {
      type: "object" as const,
      properties: {
        scope: { type: "string", enum: ["global", "mo_only", "materiaux_only"], description: "global = tout; mo_only = main d'œuvre uniquement; materiaux_only = fournitures uniquement" },
        type: { type: "string", enum: ["pct", "montant"], description: "pct = pourcentage; montant = valeur fixe" },
        value: { type: "number", description: "Valeur de la remise (ex: 10 pour 10% ou 50 pour 50€)" },
        justification: { type: "string", description: "Raison de la remise" },
      },
      required: ["scope", "type", "value"],
    },
  },
  {
    name: "change_tva_rate",
    description: "Modifie le taux TVA de tout le devis ou d'une ligne. Toujours citer la base légale.",
    input_schema: {
      type: "object" as const,
      properties: {
        scope: { type: "string", enum: ["all", "line"], description: "all = tout le devis; line = une seule ligne" },
        line_index: { type: "number", description: "Index de la ligne (requis si scope=line)" },
        taux: { type: "number", enum: TVA_RATES, description: "Nouveau taux TVA" },
        base_juridique: { type: "string", description: "Référence légale (ex: 'CGI art. 279-0 bis')" },
        justification: { type: "string", description: "Explication claire pour l'artisan" },
      },
      required: ["scope", "taux", "base_juridique", "justification"],
    },
  },
  {
    name: "update_conditions",
    description: "Met à jour les conditions particulières, le délai de réalisation ou la validité du devis.",
    input_schema: {
      type: "object" as const,
      properties: {
        conditions: { type: "string", description: "Nouvelles conditions particulières" },
        delai_realisation: { type: "string", description: "Nouveau délai (ex: '5 jours ouvrés')" },
        validite_jours: { type: "number", description: "Nouvelle durée de validité en jours" },
      },
    },
  },
  {
    name: "search_catalog",
    description: "Recherche une prestation dans le catalogue de l'artisan. Utiliser AVANT d'inventer un prix.",
    input_schema: {
      type: "object" as const,
      properties: {
        query: { type: "string", description: "Terme de recherche (ex: 'placo BA13', 'joints')" },
      },
      required: ["query"],
    },
  },
];
