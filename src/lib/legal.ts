export const LEGAL_IDENTITY = {
  product: "1minpro",
  publisher: "Tom Bax, entrepreneur individuel",
  tradeName: "Bax·IA",
  siret: "106 868 193 00017",
  address: process.env.LEGAL_ADDRESS ?? "97460 Saint-Paul, La Réunion, France",
  email: "devis@1minpro.com",
} as const;

