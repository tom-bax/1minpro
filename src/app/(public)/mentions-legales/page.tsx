import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { LEGAL_IDENTITY } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Mentions légales — 1minpro",
  description: "Informations relatives à l’éditeur et à l’hébergement du service 1minpro.",
};

export default function MentionsLegalesPage() {
  return (
    <LegalPage
      title="Mentions légales"
      description="Les informations permettant d’identifier l’éditeur du service et son hébergeur."
    >
      <section>
        <h2>Éditeur du service</h2>
        <div className="mt-3 space-y-1 text-[#5c6b78]">
          <p>{LEGAL_IDENTITY.product} est un produit édité par {LEGAL_IDENTITY.publisher}, sous le nom commercial {LEGAL_IDENTITY.tradeName}.</p>
          <p>SIRET : {LEGAL_IDENTITY.siret}</p>
          <p>Adresse professionnelle : {LEGAL_IDENTITY.address}</p>
          <p>Contact : <a href={`mailto:${LEGAL_IDENTITY.email}`}>{LEGAL_IDENTITY.email}</a></p>
        </div>
      </section>

      <section>
        <h2>Directeur de la publication</h2>
        <p className="mt-3 text-[#5c6b78]">Tom Bax, en qualité d’entrepreneur individuel.</p>
      </section>

      <section>
        <h2>Hébergement</h2>
        <p className="mt-3 text-[#5c6b78]">
          Le site est hébergé par Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723,
          États-Unis. Site : <a href="https://vercel.com">vercel.com</a>.
        </p>
      </section>

      <section>
        <h2>Propriété intellectuelle</h2>
        <p className="mt-3 text-[#5c6b78]">
          La marque, l’interface, les textes et les éléments graphiques de 1minpro sont protégés.
          Toute reproduction ou exploitation non autorisée est interdite, sauf disposition légale contraire.
        </p>
      </section>
    </LegalPage>
  );
}
