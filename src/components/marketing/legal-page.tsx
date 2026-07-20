import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

interface LegalPageProps {
  title: string;
  description: string;
  children: ReactNode;
}

export function LegalPage({ title, description, children }: LegalPageProps) {
  return (
    <div className="min-h-screen bg-[#f4f1ea] text-[#172b3d]">
      <header className="border-b border-[#d4d1c8] bg-[#fffefb]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2" aria-label="Retour à 1minpro">
            <Image src="/brand/mark.svg" alt="" width={32} height={32} className="rounded-lg" />
            <span className="font-heading text-xl font-extrabold">1minpro</span>
          </Link>
          <Link href="/" className="text-sm font-semibold text-[#5c6b78] hover:text-[#2f6668]">
            Retour au site
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#2f6668]">Informations & confiance</p>
        <h1 className="mt-4 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#617069]">{description}</p>
        <p className="mt-3 text-xs font-medium text-[#7a847f]">Dernière mise à jour : 19 juillet 2026</p>

        <article className="mt-10 space-y-9 border-2 border-[#172b3d] bg-[#fffefb] p-6 shadow-[6px_6px_0_rgba(23,43,61,0.12)] sm:p-9 [&_a]:font-semibold [&_a]:text-[#2f6668] [&_a]:underline [&_a]:underline-offset-2 [&_h2]:border-t [&_h2]:border-[#172b3d]/25 [&_h2]:pt-5 [&_h2]:font-heading [&_h2]:text-xl [&_h2]:font-bold [&_li]:leading-relaxed [&_p]:leading-relaxed [&_ul]:space-y-2">
          {children}
        </article>
      </main>

      <footer className="border-t border-[#d4d1c8] bg-[#fffefb]">
        <nav className="mx-auto flex max-w-5xl flex-wrap gap-x-5 gap-y-2 px-4 py-7 text-sm text-[#5c6b78] sm:px-6" aria-label="Pages légales">
          <Link href="/mentions-legales" className="hover:text-[#2f6668]">Mentions légales</Link>
          <Link href="/cgu" className="hover:text-[#2f6668]">CGU</Link>
          <Link href="/confidentialite" className="hover:text-[#2f6668]">Confidentialité</Link>
        </nav>
      </footer>
    </div>
  );
}
