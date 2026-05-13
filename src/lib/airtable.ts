import { DevisContenu } from "@/types/devis";

const BASE_ID = process.env.AIRTABLE_BASE;
const TABLE_ID = "tblouk6FQjO91ig1o";
const PAT = process.env.AIRTABLE_PAT;

export async function pushDevisToAirtable(params: {
  numero: string;
  contenu: DevisContenu;
  artisanNom?: string;
  metier?: string;
}) {
  if (!BASE_ID || !PAT) return;

  const { numero, contenu, artisanNom, metier } = params;

  const validiteDate = new Date();
  validiteDate.setDate(validiteDate.getDate() + (contenu.validite_jours ?? 30));

  const fields: Record<string, unknown> = {
    Numéro: numero,
    "Total TTC": contenu.total_ttc,
    "Total HT": contenu.total_ht,
    "Date création": new Date().toISOString(),
    Objet: contenu.description_travaux,
    "Lignes JSON": JSON.stringify(contenu.lignes, null, 2),
    "Date validité": validiteDate.toLocaleDateString("fr-FR"),
  };

  if (contenu.conditions) fields["Notes"] = contenu.conditions;
  if (contenu.delai_realisation) fields["Durée chantier"] = contenu.delai_realisation;
  if (artisanNom) fields["Artisan"] = artisanNom;
  if (metier) fields["Métier"] = metier;

  try {
    const res = await fetch(`https://api.airtable.com/v0/${BASE_ID}/${TABLE_ID}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PAT}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ fields }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => res.statusText);
      console.error("[airtable] push failed:", err);
    } else {
      console.log("[airtable] devis pushed:", numero);
    }
  } catch (err) {
    console.error("[airtable] network error:", err);
  }
}
