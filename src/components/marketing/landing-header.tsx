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
        className="fixed left-3 top-3 z-[60] -translate-y-24 bg-[#102a43] px-4 py-2 text-sm font-bold text-white transition-transform focus:translate-y-0"
      >
        Aller au contenu
      </a>
      <header className="sticky top-0 z-50 border-b-2 border-[#102a43] bg-[#fbfaf7]">
      <div className="mx-auto flex h-[4.35rem] max-w-[76rem] items-stretch justify-between px-3 sm:px-5">
        <Link href="/" aria-label="Accueil 1minpro">
          <span className="flex h-full items-center border-x border-[#102a43]/20 px-3 sm:px-5"><Logo /></span>
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-stretch lg:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="flex items-center border-r border-[#102a43]/20 px-4 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-[#5c6b78] transition-colors first:border-l hover:bg-[#e8e4dc] hover:text-[#102a43]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-stretch">
          <Link
            href="/login"
            className="hidden items-center border-l border-[#102a43]/20 px-4 text-xs font-bold text-[#5c6b78] transition-colors hover:bg-[#e8e4dc] hover:text-[#102a43] md:inline-flex"
          >
            Se connecter
          </Link>
          <Link
            href="/signup"
            className="hidden items-center border-l border-[#102a43]/20 px-4 text-xs font-bold text-[#102a43] transition-colors hover:bg-[#e8e4dc] hover:text-[#0f6b78] sm:inline-flex"
          >
            Créer mon espace
          </Link>
          <Link
            href="/demo"
            className="flex items-center border-x-2 border-[#102a43] bg-[#f47a2a] px-4 text-xs font-extrabold text-[#102a43] transition-colors hover:bg-[#ff914d] sm:px-5 sm:text-sm"
          >
            Tester maintenant
          </Link>
        </div>
      </div>
      </header>
    </>
  );
}
