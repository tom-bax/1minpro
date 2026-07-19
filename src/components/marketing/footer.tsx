import Link from "next/link";
import { Logo } from "./logo";

const COLONNES = [
  {
    titre: "Produit",
    liens: [
      { href: "#fonctionnalites", label: "Fonctionnalités" },
      { href: "#comment", label: "Comment ça marche" },
      { href: "#tarifs", label: "Tarifs" },
      { href: "#faq", label: "FAQ" },
    ],
  },
  {
    titre: "Compte",
    liens: [
      { href: "/signup", label: "Créer un compte" },
      { href: "/login", label: "Se connecter" },
    ],
  },
  {
    titre: "Légal",
    liens: [
      { href: "/mentions-legales", label: "Mentions légales" },
      { href: "/cgu", label: "CGU" },
      { href: "/confidentialite", label: "Confidentialité" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-[#cbd2d6] bg-[#fbfaf7]">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#5c6b78]">
              Le compagnon devis des artisans du bâtiment : photo, chiffrage, envoi et suivi dans un parcours simple.
            </p>
          </div>

          {COLONNES.map((col) => (
            <div key={col.titre}>
              <p className="text-sm font-bold text-[#102a43]">{col.titre}</p>
              <ul className="mt-4 space-y-2.5">
                {col.liens.map((lien) => (
                  <li key={lien.label}>
                    <Link
                      href={lien.href}
                      className="text-sm text-[#5c6b78] transition-colors hover:text-[#0f6b78]"
                    >
                      {lien.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center gap-2 border-t border-[#cbd2d6] pt-6 text-sm text-[#5c6b78] sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} 1minpro — Tous droits réservés.</p>
          <p>Produit français · Support en français</p>
        </div>
      </div>
    </footer>
  );
}
