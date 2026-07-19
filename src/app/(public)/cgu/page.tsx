import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { LEGAL_IDENTITY } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Conditions générales d’utilisation — 1minpro",
  description: "Conditions d’accès et d’utilisation du service 1minpro.",
};

export default function CguPage() {
  return (
    <LegalPage
      title="Conditions générales d’utilisation"
      description="Les règles simples qui encadrent l’accès à 1minpro et l’utilisation de ses fonctions d’assistance au devis."
    >
      <section>
        <h2>1. Objet</h2>
        <p className="mt-3 text-[#5c6b78]">
          1minpro aide les professionnels du bâtiment à préparer, modifier, envoyer et suivre des devis
          et factures. Le service fournit une assistance logicielle et ne remplace ni le jugement métier
          de l’artisan, ni un conseil juridique, fiscal ou comptable.
        </p>
      </section>

      <section>
        <h2>2. Compte et accès</h2>
        <ul className="mt-3 list-disc pl-5 text-[#5c6b78]">
          <li>L’utilisateur doit fournir des informations exactes et maintenir ses accès confidentiels.</li>
          <li>Le compte est réservé à une utilisation professionnelle licite.</li>
          <li>La démo publique peut être limitée en nombre de générations afin de protéger le service.</li>
        </ul>
      </section>

      <section>
        <h2>3. Validation des documents</h2>
        <p className="mt-3 text-[#5c6b78]">
          Les propositions de l’IA doivent être relues avant envoi. L’utilisateur reste responsable des
          quantités, prix, taux de TVA, mentions, assurances et engagements transmis à son client.
          Les montants sont recalculés par le service, mais cette vérification technique ne dispense pas
          du contrôle professionnel final.
        </p>
      </section>

      <section>
        <h2>4. Abonnement et paiement</h2>
        <p className="mt-3 text-[#5c6b78]">
          Les fonctions gratuites et payantes sont décrites sur la page Tarifs. Un abonnement payant peut
          être résilié depuis l’espace de gestion lorsqu’il est activé. Les conditions tarifaires applicables
          sont celles affichées au moment de la souscription.
        </p>
      </section>

      <section>
        <h2>5. Disponibilité et usages interdits</h2>
        <p className="mt-3 text-[#5c6b78]">
          L’éditeur met en œuvre des moyens raisonnables pour maintenir le service, sans garantir une
          disponibilité ininterrompue. Sont interdits : l’usage frauduleux, l’atteinte à la sécurité,
          l’extraction massive de données et la création de documents trompeurs ou illicites.
        </p>
      </section>

      <section>
        <h2>6. Contact</h2>
        <p className="mt-3 text-[#5c6b78]">
          Pour toute question concernant ces conditions : <a href={`mailto:${LEGAL_IDENTITY.email}`}>{LEGAL_IDENTITY.email}</a>.
        </p>
      </section>
    </LegalPage>
  );
}
