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
    <footer className="border-t-2 border-[#172b3d] bg-[#fffefb]">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-0 border-x-2 border-t-2 border-[#172b3d] md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="border-b border-[#172b3d] p-6 md:border-b-0 md:border-r">
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#5c6b78]">
              Le compagnon devis des artisans du bâtiment : photo, chiffrage, envoi et suivi dans un parcours simple.
            </p>
          </div>

          {COLONNES.map((col, index) => (
            <div key={col.titre} className="border-b border-[#172b3d] p-6 md:border-b-0 md:border-r last:md:border-r-0">
              <p className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.15em] text-[#2f6668]">0{index + 1} · {col.titre}</p>
              <ul className="mt-4 space-y-2.5">
                {col.liens.map((lien) => (
                  <li key={lien.label}>
                    <Link
                      href={lien.href}
                      className="text-sm text-[#5c6b78] transition-colors hover:text-[#2f6668]"
                    >
                      {lien.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2 border-2 border-[#172b3d] bg-[#f4f1ea] px-6 py-4 font-mono text-[0.65rem] uppercase tracking-[0.08em] text-[#5c6b78] sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} 1minpro — Tous droits réservés.</p>
          <p>Produit français · Support en français</p>
        </div>
      </div>
    </footer>
  );
}
