import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Garde-fou sur la migration 007.
 *
 * Sa sûreté ne tient pas à ce qu'elle contient, mais à l'ORDRE dans lequel elle
 * le fait : dédoublonner, puis amorcer le compteur, puis seulement créer l'index
 * unique. Inverser deux de ces étapes rend la migration capable d'échouer sur une
 * base réelle — précisément ce qui avait fait reporter ce chantier trois fois.
 *
 * Une migration ne s'exécute pas dans les tests : on vérifie donc sa structure,
 * comme on vérifie la mise en page des écrans authentifiés sur la source.
 */

const SQL = readFileSync(
  path.join(process.cwd(), "supabase/migrations/007_devis_numerotation.sql"),
  "utf8"
);

const positionDe = (motif: RegExp): number => SQL.search(motif);

describe("migration 007 — numérotation atomique des devis", () => {
  it("dédoublonne AVANT de créer l'index unique", () => {
    const dedoublonnage = positionDe(/row_number\(\)\s+over/i);
    const indexUnique = positionDe(/create unique index/i);

    expect(dedoublonnage).toBeGreaterThan(-1);
    expect(indexUnique).toBeGreaterThan(-1);
    // C'est TOUTE la garantie : sans cet ordre, l'index échoue sur une base
    // portant déjà des doublons, et la migration devient inapplicable.
    expect(dedoublonnage).toBeLessThan(indexUnique);
  });

  it("amorce le compteur AVANT de s'en servir", () => {
    const amorcage = positionDe(/insert into public\.devis_compteurs[\s\S]*?from public\.devis/i);
    const fonction = positionDe(/create or replace function public\.next_devis_numero/i);

    expect(amorcage).toBeGreaterThan(-1);
    // Sans amorçage, le compteur repart de 1 et entre en collision avec les
    // devis déjà numérotés.
    expect(amorcage).toBeLessThan(fonction);
  });

  it("préserve le numéro des devis DÉJÀ envoyés au client", () => {
    // Leur référence circule : c'est celle-là qui ne doit pas bouger.
    expect(SQL).toMatch(/order by\s*\(envoye_le is null\)/i);
  });

  it("est ré-exécutable sans dommage", () => {
    expect(SQL).toMatch(/create table if not exists public\.devis_compteurs/i);
    expect(SQL).toMatch(/create unique index if not exists/i);
    expect(SQL).toMatch(/create or replace function/i);
    expect(SQL).toMatch(/on conflict \(artisan_id, annee\) do update/i);
  });

  it("borne la numérotation à l'artisan authentifié", () => {
    // Même garde que next_facture_numero : `security definer` sans ce contrôle
    // laisserait n'importe qui incrémenter le compteur d'un autre.
    expect(SQL).toMatch(/security definer/i);
    expect(SQL).toMatch(/auth\.uid\(\)\s*<>\s*p_artisan/i);
  });

  it("ferme l'accès direct au compteur", () => {
    expect(SQL).toMatch(/alter table public\.devis_compteurs enable row level security/i);
    // Aucune policy : la table n'est touchée que par la fonction security definer.
    expect(SQL).not.toMatch(/create policy[^\n]*devis_compteurs/i);
  });

  it("produit le même format que le code applicatif", () => {
    // `formatDevisNumero` fait DEV-{année}-{3 chiffres} : la fonction Postgres
    // doit produire exactement la même chose, sinon les deux chemins divergent.
    expect(SQL).toMatch(/'DEV-' \|\| p_annee \|\| '-' \|\| lpad\(v_seq::text, 3, '0'\)/);
  });
});
