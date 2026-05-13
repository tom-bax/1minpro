import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white py-8">
      <div className="container mx-auto max-w-5xl px-4 flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
        <p className="text-sm text-slate-400">
          © {new Date().getFullYear()} 1minpro — Tous droits réservés
        </p>
        <nav className="flex gap-4 text-sm text-slate-400">
          <Link href="#" className="hover:text-slate-600">
            Mentions légales
          </Link>
          <Link href="#" className="hover:text-slate-600">
            CGU
          </Link>
          <Link href="#" className="hover:text-slate-600">
            Politique de confidentialité
          </Link>
          <Link href="#" className="hover:text-slate-600">
            Contact
          </Link>
        </nav>
      </div>
    </footer>
  );
}
