import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le lint est propre (`npm run lint` = 0 erreur) : on l'applique au build
  // pour bloquer toute régression de qualité avant déploiement.
  serverExternalPackages: ["@react-pdf/renderer", "canvas"],
};

export default nextConfig;
