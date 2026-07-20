import Link from "next/link";
import { Logo } from "./logo";

const NAV = [
  { href: "#comment", label: "Comment ça marche" },
  { href: "#tarifs", label: "Tarifs" },
];

export function LandingHeader() {
  return (
    <>
      <a
        href="#main-content"
        className="fixed left-3 top-3 z-[60] -translate-y-24 bg-[#172b3d] px-4 py-2 text-sm font-bold text-white transition-transform focus:translate-y-0"
      >
        Aller au contenu
      </a>
      <header className="sticky top-0 z-50 border-b border-[#d4d1c8] bg-[#fffefb]/95 backdrop-blur-md">
      <div className="mx-auto flex h-[4.35rem] max-w-[76rem] items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Accueil 1minpro">
          <span className="flex h-full items-center"><Logo /></span>
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center gap-7 lg:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-[#5c6b78] transition-colors hover:text-[#172b3d]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden px-3 py-2 text-xs font-bold text-[#5c6b78] transition-colors hover:text-[#172b3d] md:inline-flex"
          >
            Se connecter
          </Link>
          <Link
            href="/signup"
            className="hidden px-3 py-2 text-xs font-bold text-[#172b3d] transition-colors hover:text-[#2f6668] sm:inline-flex"
          >
            Créer mon espace
          </Link>
          <Link
            href="/demo"
            className="flex min-h-11 items-center rounded-lg bg-[#b9562f] px-4 text-xs font-extrabold text-white transition-colors hover:bg-[#a54827] sm:px-5 sm:text-sm"
          >
            Tester maintenant
          </Link>
        </div>
      </div>
      </header>
    </>
  );
}
