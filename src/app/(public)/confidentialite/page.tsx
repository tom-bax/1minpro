import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { LEGAL_IDENTITY } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Politique de confidentialité — 1minpro",
  description: "Comment 1minpro collecte, utilise et protège les données personnelles.",
};

export default function ConfidentialitePage() {
  return (
    <LegalPage
      title="Politique de confidentialité"
      description="Une présentation lisible des données utilisées par 1minpro, de leur finalité et de tes droits."
    >
      <section>
        <h2>Responsable du traitement</h2>
        <p className="mt-3 text-[#5c6b78]">
          {LEGAL_IDENTITY.publisher}, sous le nom commercial {LEGAL_IDENTITY.tradeName}, est responsable
          des traitements réalisés pour fournir 1minpro. Contact : <a href={`mailto:${LEGAL_IDENTITY.email}`}>{LEGAL_IDENTITY.email}</a>.
        </p>
      </section>

      <section>
        <h2>Données traitées</h2>
        <ul className="mt-3 list-disc pl-5 text-[#5c6b78]">
          <li>identifiants du compte et informations du profil professionnel ;</li>
          <li>coordonnées des clients saisies par l’utilisateur ;</li>
          <li>descriptions, photos, tarifs, devis, factures et échanges nécessaires au service ;</li>
          <li>données techniques de sécurité, de limitation d’usage et de diagnostic ;</li>
          <li>informations de souscription et références de paiement lorsque l’abonnement est activé.</li>
        </ul>
      </section>

      <section>
        <h2>Pourquoi ces données sont utilisées</h2>
        <ul className="mt-3 list-disc pl-5 text-[#5c6b78]">
          <li>créer le compte et exécuter le service demandé ;</li>
          <li>générer et conserver les documents professionnels ;</li>
          <li>envoyer les devis, recueillir une réponse et effectuer les relances demandées ;</li>
          <li>sécuriser la plateforme, prévenir les abus et corriger les erreurs ;</li>
          <li>respecter les obligations légales, comptables et de facturation.</li>
        </ul>
      </section>

      <section>
        <h2>Bases légales</h2>
        <ul className="mt-3 list-disc pl-5 text-[#5c6b78]">
          <li>l’exécution du contrat pour créer le compte, générer et conserver les documents demandés ;</li>
          <li>l’intérêt légitime pour sécuriser le service, prévenir les abus et améliorer sa fiabilité ;</li>
          <li>le respect d’une obligation légale pour la conservation des pièces de facturation ;</li>
          <li>le consentement lorsqu’une fonction facultative le requiert.</li>
        </ul>
      </section>

      <section>
        <h2>Prestataires</h2>
        <p className="mt-3 text-[#5c6b78]">
          1minpro s’appuie notamment sur Supabase (authentification et base de données), Anthropic
          (fonctions d’intelligence artificielle), Vercel (hébergement), Resend (emails), Upstash
          (limitation d’usage), Sentry (diagnostic) et Stripe (paiement). Seules les données nécessaires
          à la fonction utilisée leur sont transmises, selon leurs engagements contractuels applicables.
        </p>
      </section>

      <section>
        <h2>Durées de conservation</h2>
        <ul className="mt-3 list-disc pl-5 text-[#5c6b78]">
          <li>compte et profil : pendant l’utilisation du service, puis suppression ou anonymisation après clôture, sous réserve d’un litige ;</li>
          <li>devis et factures : durée nécessaire au service, puis archivage selon les obligations comptables applicables, pouvant atteindre dix ans ;</li>
          <li>journaux techniques et données de sécurité : durée limitée à l’analyse de l’incident ou à la prévention des abus ;</li>
          <li>données de paiement : gérées par Stripe ; 1minpro ne conserve pas les numéros complets de carte.</li>
        </ul>
        <p className="mt-3 text-[#5c6b78]">
          Des mesures de contrôle d’accès, de chiffrement des échanges et de journalisation limitée protègent le service.
        </p>
      </section>

      <section>
        <h2>Transferts hors Espace économique européen</h2>
        <p className="mt-3 text-[#5c6b78]">
          Certains prestataires internationaux peuvent traiter des données hors de l’Espace économique
          européen. Ces transferts doivent être encadrés par une décision d’adéquation ou des garanties
          appropriées, notamment les clauses contractuelles types de la Commission européenne. Les détails
          applicables sont disponibles dans les engagements contractuels de chaque prestataire.
        </p>
      </section>

      <section>
        <h2>Cookies</h2>
        <p className="mt-3 text-[#5c6b78]">
          Le service utilise des cookies techniques nécessaires à l’authentification et à la sécurité.
          Aucun cookie publicitaire n’est installé par 1minpro sur la version actuelle du site.
        </p>
      </section>

      <section>
        <h2>Tes droits</h2>
        <p className="mt-3 text-[#5c6b78]">
          Tu peux demander l’accès, la rectification, l’effacement, la limitation, la portabilité ou
          t’opposer à certains traitements en écrivant à <a href={`mailto:${LEGAL_IDENTITY.email}`}>{LEGAL_IDENTITY.email}</a>.
          Tu peux également déposer une réclamation auprès de la CNIL sur <a href="https://www.cnil.fr">cnil.fr</a>.
        </p>
      </section>
    </LegalPage>
  );
}
