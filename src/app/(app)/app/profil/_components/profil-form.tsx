"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { saveProfile, type ProfileFormData } from "../_actions/save-profile";

const CERTIF_OPTIONS = [
  { value: "RGE", label: "RGE (Reconnu Garant de l'Environnement)" },
  { value: "Qualibat", label: "Qualibat" },
  { value: "QualiPV", label: "QualiPV" },
  { value: "Qualifelec", label: "Qualifelec" },
  { value: "OPQIBI", label: "OPQIBI" },
];

interface Props {
  initial: Partial<ProfileFormData> & {
    certifications?: Array<{ type: string; numero?: string; organisme?: string }>;
    assurance_decennale?: { assureur?: string; numero_contrat?: string; validite?: string };
  };
}

export function ProfilForm({ initial }: Props) {
  const [loading, setLoading] = useState(false);

  // Identité
  const [raisonSociale, setRaisonSociale] = useState(initial.raison_sociale ?? "");
  const [siret, setSiret] = useState(initial.siret ?? "");
  const [adresse, setAdresse] = useState(initial.adresse_complete ?? "");
  const [telephone, setTelephone] = useState(initial.telephone ?? "");
  const [emailPro, setEmailPro] = useState(initial.email_pro ?? "");

  // Tarification
  const [tauxHoraire, setTauxHoraire] = useState(String(initial.taux_horaire ?? ""));
  const [margeMat, setMargeMat] = useState(String(initial.marge_materiaux_pct ?? ""));
  const [tvaDefault, setTvaDefault] = useState(String(initial.tva_default ?? "10"));
  const [acomptePct, setAcomptePct] = useState(String(initial.acompte_pct ?? "30"));
  const [delaiPaiement, setDelaiPaiement] = useState(String(initial.delai_paiement_jours ?? "30"));

  // Assurance décennale
  const [assureur, setAssureur] = useState(initial.assurance_decennale?.assureur ?? "");
  const [numeroContrat, setNumeroContrat] = useState(initial.assurance_decennale?.numero_contrat ?? "");
  const [validiteAssurance, setValiditeAssurance] = useState(initial.assurance_decennale?.validite ?? "");

  // Certifications
  const [certifs, setCertifs] = useState<Set<string>>(
    new Set((initial.certifications ?? []).map((c) => c.type))
  );

  // Médiateur
  const [tvaIntra, setTvaIntra] = useState(initial.tva_intra ?? "");
  const [mediateurNom, setMediateurNom] = useState(initial.mediateur_nom ?? "");
  const [mediateurUrl, setMediateurUrl] = useState(initial.mediateur_url ?? "");

  function toggleCertif(value: string) {
    setCertifs((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const payload: ProfileFormData = {
      raison_sociale: raisonSociale,
      siret: siret.replace(/\s/g, ""),
      adresse_complete: adresse || undefined,
      telephone: telephone || undefined,
      email_pro: emailPro || undefined,
      taux_horaire: tauxHoraire ? Number(tauxHoraire) : undefined,
      marge_materiaux_pct: margeMat ? Number(margeMat) : undefined,
      tva_default: tvaDefault ? (Number(tvaDefault) as 5.5 | 10 | 20) : undefined,
      acompte_pct: acomptePct ? Number(acomptePct) : undefined,
      delai_paiement_jours: delaiPaiement ? Number(delaiPaiement) : undefined,
      assurance_decennale: (assureur || numeroContrat || validiteAssurance)
        ? { assureur: assureur || undefined, numero_contrat: numeroContrat || undefined, validite: validiteAssurance || undefined }
        : undefined,
      certifications: Array.from(certifs).map((type) => ({ type })),
      tva_intra: tvaIntra || undefined,
      mediateur_nom: mediateurNom || undefined,
      mediateur_url: mediateurUrl || undefined,
    };

    const result = await saveProfile(payload);
    setLoading(false);

    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success("Profil enregistré !");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Section 1 — Identité */}
      <section className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-foreground">Identité professionnelle</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="raison_sociale">Raison sociale *</Label>
            <Input
              id="raison_sociale"
              value={raisonSociale}
              onChange={(e) => setRaisonSociale(e.target.value)}
              placeholder="Mon Entreprise Bâtiment"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="siret">SIRET * (14 chiffres)</Label>
            <Input
              id="siret"
              value={siret}
              onChange={(e) => setSiret(e.target.value)}
              placeholder="12345678901234"
              maxLength={14}
              required
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adresse">Adresse complète</Label>
          <Input
            id="adresse"
            value={adresse}
            onChange={(e) => setAdresse(e.target.value)}
            placeholder="12 rue de la Paix, 75001 Paris"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="telephone">Téléphone</Label>
            <Input
              id="telephone"
              value={telephone}
              onChange={(e) => setTelephone(e.target.value)}
              placeholder="06 12 34 56 78"
              type="tel"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email_pro">Email professionnel</Label>
            <Input
              id="email_pro"
              value={emailPro}
              onChange={(e) => setEmailPro(e.target.value)}
              placeholder="contact@monentreprise.fr"
              type="email"
            />
          </div>
        </div>
      </section>

      {/* Section 2 — Tarification */}
      <section className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-foreground">Tarification</h2>
        <p className="text-xs text-muted-foreground">Ces données calibrent le moteur IA pour générer des devis précis.</p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="taux_horaire">Taux horaire MO (€/h HT)</Label>
            <Input
              id="taux_horaire"
              value={tauxHoraire}
              onChange={(e) => setTauxHoraire(e.target.value)}
              placeholder="ex: 45"
              type="number"
              step="0.5"
              min="0"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="marge_mat">Marge matériaux (%)</Label>
            <Input
              id="marge_mat"
              value={margeMat}
              onChange={(e) => setMargeMat(e.target.value)}
              placeholder="ex: 25"
              type="number"
              step="1"
              min="0"
              max="200"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tva_default">TVA par défaut</Label>
            <Select value={tvaDefault} onValueChange={(v) => setTvaDefault(v ?? "10")}>
              <SelectTrigger id="tva_default">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="5.5">5,5% — Amélioration énergétique</SelectItem>
                <SelectItem value="10">10% — Rénovation logement</SelectItem>
                <SelectItem value="20">20% — Taux normal</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acompte">Acompte demandé (%)</Label>
            <Input
              id="acompte"
              value={acomptePct}
              onChange={(e) => setAcomptePct(e.target.value)}
              placeholder="ex: 30"
              type="number"
              step="5"
              min="0"
              max="100"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="delai_paiement">Délai de paiement (jours)</Label>
            <Input
              id="delai_paiement"
              value={delaiPaiement}
              onChange={(e) => setDelaiPaiement(e.target.value)}
              placeholder="ex: 30"
              type="number"
              step="1"
              min="0"
            />
          </div>
        </div>
      </section>

      {/* Section 3 — Assurance décennale */}
      <section className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-foreground">Assurance décennale</h2>
        <p className="text-xs text-muted-foreground">Mentionnée obligatoirement sur chaque devis.</p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="assureur">Nom de l&apos;assureur</Label>
            <Input
              id="assureur"
              value={assureur}
              onChange={(e) => setAssureur(e.target.value)}
              placeholder="ex: Allianz"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="numero_contrat">Numéro de contrat</Label>
            <Input
              id="numero_contrat"
              value={numeroContrat}
              onChange={(e) => setNumeroContrat(e.target.value)}
              placeholder="ex: DEC-2024-12345"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="validite">Validité (année ou date)</Label>
            <Input
              id="validite"
              value={validiteAssurance}
              onChange={(e) => setValiditeAssurance(e.target.value)}
              placeholder="ex: 2026"
            />
          </div>
        </div>
      </section>

      {/* Section 4 — Certifications */}
      <section className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-foreground">Certifications & Labels</h2>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CERTIF_OPTIONS.map((opt) => (
            <label key={opt.value} className="flex items-center gap-3 cursor-pointer rounded-lg border border-border px-3 py-2.5 hover:bg-card transition-colors">
              <input
                type="checkbox"
                checked={certifs.has(opt.value)}
                onChange={() => toggleCertif(opt.value)}
                className="h-4 w-4 rounded border-border text-primary"
              />
              <span className="text-sm text-foreground">{opt.label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* Section 5 — TVA intracommunautaire */}
      <section className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-foreground">TVA intracommunautaire</h2>
        <p className="text-xs text-muted-foreground">
          Mention obligatoire sur tes factures si tu es assujetti à la TVA
          (art. 242 nonies A du CGI). Laisse vide si tu es en franchise en base.
        </p>
        <div className="space-y-1.5 sm:max-w-xs">
          <Label htmlFor="tva_intra">Numéro de TVA</Label>
          <Input
            id="tva_intra"
            value={tvaIntra}
            onChange={(e) => setTvaIntra(e.target.value)}
            placeholder="FR12345678901"
            maxLength={20}
          />
        </div>
      </section>

      {/* Section 6 — Médiateur */}
      <section className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-foreground">Médiateur de la consommation</h2>
        <p className="text-xs text-muted-foreground">Mention légale obligatoire sur les devis (art. L.612-1 Code conso.).</p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="mediateur_nom">Nom du médiateur</Label>
            <Input
              id="mediateur_nom"
              value={mediateurNom}
              onChange={(e) => setMediateurNom(e.target.value)}
              placeholder="ex: MEDICYS"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mediateur_url">Site du médiateur</Label>
            <Input
              id="mediateur_url"
              value={mediateurUrl}
              onChange={(e) => setMediateurUrl(e.target.value)}
              placeholder="https://www.medicys.fr"
              type="url"
            />
          </div>
        </div>
      </section>

      <div className="flex justify-end pb-8">
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {loading ? "Enregistrement…" : "Enregistrer le profil"}
        </button>
      </div>
    </form>
  );
}
