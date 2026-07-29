"use client";

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";

/**
 * Frontière d'erreur des pages (segment racine).
 *
 * `global-error.tsx` ne capte que les erreurs du layout racine : sans ce
 * fichier, une erreur d'exécution dans une page servait l'écran d'erreur brut
 * de Next (anglais, sans marque, sans issue). On reprend le même langage et on
 * offre deux sorties : relancer, ou revenir à l'accueil.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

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
          Le chrono s’est arrêté
        </p>

        <h1 className="mt-3 font-heading text-[clamp(2rem,7vw,3rem)] font-bold leading-[1.05]">
          On remet 1minpro en route.
        </h1>

        <p className="mx-auto mt-4 max-w-md text-[17px] leading-relaxed text-[#5c6b78]">
          L’erreur a été enregistrée de notre côté. Relance la page : tes devis
          et tes tarifs sont intacts.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#b9562f] px-6 py-3 text-base font-extrabold text-white transition-colors hover:bg-[#a54827] sm:w-auto"
          >
            Réessayer
          </button>
          <Link
            href="/app"
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-[#d4d1c8] bg-white px-6 py-3 text-base font-bold text-[#172b3d] transition-colors hover:bg-[#eee9de] sm:w-auto"
          >
            Revenir à mon espace
          </Link>
        </div>

        {error.digest && (
          <p className="mt-6 text-xs text-[#636d68]">
            Référence à communiquer au support : {error.digest}
          </p>
        )}
      </section>
    </main>
  );
}
