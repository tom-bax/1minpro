import Link from "next/link";
import { Logo } from "./logo";

const NAV = [
  { href: "#fonctionnalites", label: "Fonctionnalités" },
  { href: "#comment", label: "Comment ça marche" },
  { href: "#tarifs", label: "Tarifs" },
  { href: "#faq", label: "FAQ" },
];

export function LandingHeader() {
  return (
    <>
      <a
        href="#main-content"
        className="fixed left-3 top-3 z-[60] -translate-y-24 rounded-lg bg-[#102a43] px-4 py-2 text-sm font-bold text-white transition-transform focus:translate-y-0"
      >
        Aller au contenu
      </a>
      <header className="sticky top-0 z-50 border-b border-[#cbd2d6]/90 bg-[#e8e4dc]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Accueil 1minpro">
          <Logo />
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center gap-6 lg:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-semibold text-[#5c6b78] transition-colors hover:text-[#102a43]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-[#5c6b78] transition-colors hover:text-[#102a43] md:inline-flex"
          >
            Se connecter
          </Link>
          <Link
            href="/signup"
            className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-[#102a43] transition-colors hover:text-[#0f6b78] sm:inline-flex"
          >
            Créer mon espace
          </Link>
          <Link
            href="/demo"
            className="rounded-xl bg-[#f47a2a] px-4 py-2.5 text-sm font-bold text-[#102a43] transition-transform hover:-translate-y-0.5"
          >
            Tester maintenant
          </Link>
        </div>
      </div>
      </header>
    </>
  );
}
