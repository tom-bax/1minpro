/**
 * Script de seed : ingère les données réelles de l'artisan partenaire dans Supabase.
 *
 * Usage :
 *   npx tsx scripts/seed-artisan-data.ts --artisan-id=<uuid>
 *
 * Prérequis :
 *   - Variables SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY dans .env.local
 *   - Dossier data/artisan/ rempli par l'artisan (questionnaire Phase 0)
 *   - L'artisan doit déjà avoir un compte (id connu)
 */

import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

// ── Config ────────────────────────────────────────────────────────────────────
const DATA_DIR = path.resolve(process.cwd(), "data/artisan");
const REPORT_PATH = path.resolve(DATA_DIR, "seed-report.md");

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) throw new Error(".env.local introuvable");
  const lines = fs.readFileSync(envPath, "utf-8").split("\n");
  for (const line of lines) {
    const [key, ...rest] = line.split("=");
    if (key && rest.length) process.env[key.trim()] = rest.join("=").trim();
  }
}

function getArtisanId(): string {
  const arg = process.argv.find((a) => a.startsWith("--artisan-id="));
  if (!arg) throw new Error("Argument --artisan-id=<uuid> requis");
  return arg.split("=")[1];
}

// ── Types internes ────────────────────────────────────────────────────────────
interface TarifsHoraires {
  taux_horaire_mo: number;
  marge_materiaux_pct: number;
  tva_defaut: number;
  zone_intervention: { departements: string[]; codes_postaux_principaux: string[] };
  acompte_pct: number;
  delai_paiement_jours: number;
}

interface PrestationRaw {
  id: string;
  nom: string;
  categorie: string;
  description: string;
  unite: string;
  temps_minutes_par_unite: number | null;
  prix_mo_unitaire_ht: number | null;
  materiaux_typiques: Array<{ nom: string; quantite_par_unite: number }>;
  notes: string;
}

interface FournisseurRow {
  reference: string;
  nom_materiau: string;
  categorie: string;
  fournisseur: string;
  prix_achat_ht: string;
  unite: string;
  conditionnement: string;
  notes: string;
}

// ── Lecture des fichiers ──────────────────────────────────────────────────────
function readJson<T>(filename: string): T {
  const p = path.join(DATA_DIR, filename);
  if (!fs.existsSync(p)) throw new Error(`Fichier manquant : ${filename}`);
  return JSON.parse(fs.readFileSync(p, "utf-8")) as T;
}

function parseCsv(filename: string): FournisseurRow[] {
  const p = path.join(DATA_DIR, filename);
  if (!fs.existsSync(p)) throw new Error(`Fichier manquant : ${filename}`);
  const lines = fs.readFileSync(p, "utf-8").split("\n").filter(Boolean);
  const [headerLine, ...rows] = lines;
  const headers = headerLine.split(",");
  return rows.map((row) => {
    const values = row.split(",");
    return Object.fromEntries(headers.map((h, i) => [h.trim(), (values[i] ?? "").trim()])) as unknown as FournisseurRow;
  });
}

// ── Seed ──────────────────────────────────────────────────────────────────────
async function main() {
  loadEnv();
  const artisanId = getArtisanId();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY manquant");

  const supabase = createClient(url, key);
  const report: string[] = [`# Rapport de seed artisan — ${new Date().toLocaleString("fr-FR")}`, ""];

  // ── 1. Tarifs horaires → update profiles ─────────────────────────────────
  console.log("📋 Lecture tarifs-horaires.json...");
  const tarifs = readJson<TarifsHoraires>("tarifs-horaires.json");

  const missingTarifs: string[] = [];
  if (!tarifs.taux_horaire_mo) missingTarifs.push("taux_horaire_mo");
  if (!tarifs.marge_materiaux_pct) missingTarifs.push("marge_materiaux_pct");
  if (!tarifs.tva_defaut) missingTarifs.push("tva_defaut");
  if (missingTarifs.length) {
    report.push(`## ⚠️ Tarifs incomplets`, `Champs manquants : ${missingTarifs.join(", ")}`, "");
    console.warn("⚠️  Tarifs incomplets :", missingTarifs.join(", "));
  }

  const { error: profileErr } = await supabase
    .from("profiles")
    .update({
      taux_horaire: tarifs.taux_horaire_mo,
      marge_materiaux_pct: tarifs.marge_materiaux_pct,
      tva_default: tarifs.tva_defaut,
      marge_default: tarifs.marge_materiaux_pct,
      zone_intervention: {
        departements: tarifs.zone_intervention?.departements ?? [],
        codes_postaux: tarifs.zone_intervention?.codes_postaux_principaux ?? [],
      },
      acompte_pct: tarifs.acompte_pct,
      delai_paiement_jours: tarifs.delai_paiement_jours,
    })
    .eq("id", artisanId);

  if (profileErr) throw new Error(`Erreur update profiles : ${profileErr.message}`);
  report.push(`## Tarifs horaires`, `- Taux horaire MO : ${tarifs.taux_horaire_mo}€/h`, `- Marge matériaux : ${tarifs.marge_materiaux_pct}%`, `- TVA défaut : ${tarifs.tva_defaut}%`, "");
  console.log("✅ Profil artisan mis à jour");

  // ── 2. Prestations catalogue ──────────────────────────────────────────────
  console.log("🏗️  Lecture prestations-catalogue.json...");
  const { prestations }: { prestations: PrestationRaw[] } = readJson("prestations-catalogue.json");

  const prestationsToInsert = prestations.map((p) => ({
    artisan_id: artisanId,
    nom: p.nom,
    categorie: p.categorie,
    description: p.description,
    unite: p.unite,
    temps_minutes_par_unite: p.temps_minutes_par_unite,
    prix_mo_unitaire_ht: p.prix_mo_unitaire_ht,
    materiaux_associes: (p.materiaux_typiques ?? []).map((m) => ({
      nom: m.nom,
      quantite_par_unite: m.quantite_par_unite,
    })),
  }));

  // Supprimer les anciennes prestations pour re-seed propre
  await supabase.from("prestations_catalogue").delete().eq("artisan_id", artisanId);
  const { error: prestErr, data: prestInserted } = await supabase
    .from("prestations_catalogue")
    .insert(prestationsToInsert)
    .select("id");

  if (prestErr) throw new Error(`Erreur insert prestations : ${prestErr.message}`);

  const prestationsAvecTemps = prestations.filter((p) => p.temps_minutes_par_unite);
  const prestationsSansTemps = prestations.filter((p) => !p.temps_minutes_par_unite);

  report.push(`## Catalogue de prestations`, `- **${prestInserted?.length ?? 0} prestations insérées**`);
  if (prestationsAvecTemps.length) {
    report.push(`- Avec temps renseigné : ${prestationsAvecTemps.length}`);
  }
  if (prestationsSansTemps.length) {
    report.push(`- ⚠️ Sans temps (à remplir) : ${prestationsSansTemps.map((p) => p.nom).join(", ")}`);
  }
  report.push("");
  console.log(`✅ ${prestInserted?.length} prestations insérées`);

  // ── 3. Matériaux / fournisseurs ───────────────────────────────────────────
  console.log("📦 Lecture fournisseurs-prix.csv...");
  const fournisseurs = parseCsv("fournisseurs-prix.csv");

  const materiauxToInsert = fournisseurs
    .filter((f) => f.nom_materiau?.trim())
    .map((f) => ({
      artisan_id: artisanId,
      nom: f.nom_materiau,
      categorie: f.categorie || null,
      fournisseur: f.fournisseur || null,
      reference: f.reference || null,
      prix_achat_ht: f.prix_achat_ht ? parseFloat(f.prix_achat_ht) : null,
      unite: f.unite || "m²",
      conditionnement: f.conditionnement || null,
    }));

  await supabase.from("materiaux").delete().eq("artisan_id", artisanId);
  const { error: matErr, data: matInserted } = await supabase
    .from("materiaux")
    .insert(materiauxToInsert)
    .select("id");

  if (matErr) throw new Error(`Erreur insert matériaux : ${matErr.message}`);

  const matAvecPrix = materiauxToInsert.filter((m) => m.prix_achat_ht !== null);
  const matSansPrix = materiauxToInsert.filter((m) => m.prix_achat_ht === null);

  report.push(`## Catalogue matériaux`, `- **${matInserted?.length ?? 0} matériaux insérés**`, `- Avec prix d'achat : ${matAvecPrix.length}`, `- ⚠️ Sans prix (à compléter) : ${matSansPrix.length}`, "");
  console.log(`✅ ${matInserted?.length} matériaux insérés`);

  // ── 4. Rapport final ──────────────────────────────────────────────────────
  report.push(
    `## Résumé`,
    `| Élément | Valeur |`,
    `|---------|--------|`,
    `| Taux horaire | ${tarifs.taux_horaire_mo ?? "❌ manquant"}€/h |`,
    `| Marge matériaux | ${tarifs.marge_materiaux_pct ?? "❌ manquant"}% |`,
    `| Prestations | ${prestInserted?.length ?? 0} |`,
    `| Prestations sans temps | ${prestationsSansTemps.length} |`,
    `| Matériaux | ${matInserted?.length ?? 0} |`,
    `| Matériaux sans prix | ${matSansPrix.length} |`,
    "",
    missingTarifs.length || prestationsSansTemps.length || matSansPrix.length > matAvecPrix.length
      ? `## ⚠️ Actions requises\n${[
          ...missingTarifs.map((f) => `- Renseigner \`${f}\` dans tarifs-horaires.json`),
          ...prestationsSansTemps.map((p) => `- Renseigner le temps pour "${p.nom}"`),
          matSansPrix.length > matAvecPrix.length ? `- Compléter les prix dans fournisseurs-prix.csv (${matSansPrix.length} manquants)` : "",
        ].filter(Boolean).join("\n")}`
      : `## ✅ Données complètes\n\nTous les champs critiques sont renseignés. Le moteur IA peut utiliser le catalogue calibré.`
  );

  fs.writeFileSync(REPORT_PATH, report.join("\n"));
  console.log(`\n📊 Rapport généré : ${REPORT_PATH}`);
  console.log("🎉 Seed terminé avec succès !");
}

main().catch((err) => {
  console.error("❌ Erreur seed :", err.message);
  process.exit(1);
});
