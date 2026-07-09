import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le lint est propre (`npm run lint` = 0 erreur) : on l'applique au build
  // pour bloquer toute régression de qualité avant déploiement.
  serverExternalPackages: ["@react-pdf/renderer", "canvas"],
  // Photo → devis : les photos (base64) dépassent la limite par défaut (1 Mo)
  // des Server Actions. Redimensionnées côté client à ~1280px, 3 max → 6 Mo suffit.
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
