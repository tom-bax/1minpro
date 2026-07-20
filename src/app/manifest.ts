import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "1minpro — Compagnon devis des artisans",
    short_name: "1minpro",
    description:
      "Décris le chantier, vérifie le devis et envoie-le pendant que la visite est encore fraîche.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F1EA",
    theme_color: "#172B3D",
    lang: "fr",
    icons: [
      { src: "/brand/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/app-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
