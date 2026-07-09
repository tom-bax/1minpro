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
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              Le devis en 1 minute avec l&apos;IA, pour les artisans du bâtiment. Chiffre, envoie,
              signe et facture — depuis une simple photo.
            </p>
          </div>

          {COLONNES.map((col) => (
            <div key={col.titre}>
              <p className="text-sm font-semibold text-foreground">{col.titre}</p>
              <ul className="mt-4 space-y-2.5">
                {col.liens.map((lien) => (
                  <li key={lien.label}>
                    <Link
                      href={lien.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {lien.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center gap-2 border-t border-border pt-6 text-sm text-muted-foreground sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} 1minpro — Tous droits réservés.</p>
          <p>Fait en France · Hébergé en Europe</p>
        </div>
      </div>
    </footer>
  );
}
