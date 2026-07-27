import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Page introuvable — 1minpro",
  robots: { index: false, follow: true },
};

/**
 * 404 de marque.
 *
 * Sans ce fichier, Next sert sa page par défaut : fond noir, texte **en
 * anglais** (« This page could not be found »), aucun retour possible. Pour un
 * visiteur arrivé par un lien mort ou une URL mal recopiée, le produit a l'air
 * cassé. On reprend le langage de `global-error.tsx` (repère de chantier,
 * palette papier/encre) et on propose toujours une porte de sortie.
 */
export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f1ea] px-6 py-16 text-[#172b3d]">
      <section className="w-full max-w-lg text-center">
        <div
          aria-hidden="true"
          className="mx-auto mb-7 grid h-[72px] w-[72px] place-items-center rounded-full border-[5px] border-[#8eafb0] bg-[#172b3d] font-heading text-4xl font-extrabold text-[#fffefb]"
        >
          1
        </div>

        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#2f6668]">
          Repère introuvable
        </p>

        <h1 className="mt-3 font-heading text-[clamp(2rem,7vw,3rem)] font-bold leading-[1.05]">
          Cette page n’est pas au plan.
        </h1>

        <p className="mx-auto mt-4 max-w-md text-[17px] leading-relaxed text-[#5c6b78]">
          Le lien est peut-être périmé, ou l’adresse a été recopiée de travers.
          Reprends depuis l’accueil — ton travail, lui, n’a pas bougé.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#b9562f] px-6 py-3 text-base font-extrabold text-white transition-colors hover:bg-[#a54827] sm:w-auto"
          >
            Retour à l’accueil
          </Link>
          <Link
            href="/app"
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-[#d4d1c8] bg-white px-6 py-3 text-base font-bold text-[#172b3d] transition-colors hover:bg-[#eee9de] sm:w-auto"
          >
            Ouvrir mon espace
          </Link>
        </div>
      </section>
    </main>
  );
}
