import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card py-8">
      <div className="container mx-auto max-w-5xl px-4 flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
        <p className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} 1minpro — Tous droits réservés
        </p>
        <nav className="flex gap-4 text-sm text-muted-foreground">
          <Link href="#" className="hover:text-muted-foreground">
            Mentions légales
          </Link>
          <Link href="#" className="hover:text-muted-foreground">
            CGU
          </Link>
          <Link href="#" className="hover:text-muted-foreground">
            Politique de confidentialité
          </Link>
          <Link href="#" className="hover:text-muted-foreground">
            Contact
          </Link>
        </nav>
      </div>
    </footer>
  );
}
