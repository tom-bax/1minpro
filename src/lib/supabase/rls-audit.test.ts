import { describe, it, expect } from "vitest";
// L'analyseur est un module Node pur (`.mjs`) : il doit tourner aussi bien dans
// Vitest que dans `node scripts/verify-rls.mjs`, sans etape de compilation.
import { auditerSql, predicatContraint } from "../../../scripts/lib/rls-audit.mjs";

/**
 * Garde-fou structurel — il lit du SQL, pas du TypeScript.
 *
 * POURQUOI CE TEST EXISTE. Le depot a porte pendant des mois une policy dont le
 * commentaire disait « restreinte au token » et dont le predicat ne comparait
 * aucun token. Le SQL etait valide, l'application fonctionnait, aucun test ne
 * pouvait bouger : le defaut n'existait que dans le SENS du predicat.
 *
 * CE TEST EST LE CONTROLE POSITIF exige par la discipline de verification :
 * avant de croire un audit qui affirme une ABSENCE de defaut, on lui donne un
 * cas fautif CONNU et on exige qu'il echoue. Un audit qui ne sait pas dire non
 * ne prouve rien quand il dit oui.
 */

const RLS = "alter table public.devis enable row level security;";

describe("predicatContraint", () => {
  it("accepte un predicat qui rattache la ligne a l'appelant", () => {
    expect(predicatContraint("auth.uid() = artisan_id")).toBe(true);
    expect(predicatContraint("AUTH.UID() = artisan_id")).toBe(true);
    expect(predicatContraint("auth.jwt() ->> 'role' = 'pro'")).toBe(true);
  });

  it("refuse un predicat qui ne decide que sur le contenu de la ligne", () => {
    expect(predicatContraint("share_token is not null")).toBe(false);
    expect(predicatContraint("true")).toBe(false);
    expect(predicatContraint(null)).toBe(false);
    expect(predicatContraint("")).toBe(false);
  });
});

describe("auditerSql — controle positif : le defaut reel du depot", () => {
  // Predicat COPIE MOT POUR MOT de 002_sharing_acceptance.sql avant correctif.
  const policyFautive = `
    create policy "devis public read by token" on public.devis
      for select
      using (
        share_token is not null
        and (share_expires_at is null or share_expires_at > now())
      );
  `;

  it("signale la policy de partage public comme non contrainte", () => {
    const r = auditerSql([
      { nom: "schema.sql", sql: `create table public.devis (id uuid);\n${RLS}\n${policyFautive}` },
    ]);
    expect(r.defauts).toHaveLength(1);
    expect(r.defauts[0].table).toBe("devis");
    expect(r.defauts[0].policy).toBe("devis public read by token");
    expect(r.defauts[0].gravite).toBe("critique");
  });

  it("la declare saine des lors qu'un rattachement a l'appelant apparait", () => {
    const r = auditerSql([
      {
        nom: "schema.sql",
        sql: `create table public.devis (id uuid);\n${RLS}
          create policy "devis own" on public.devis for all
            using (auth.uid() = artisan_id);`,
      },
    ]);
    expect(r.defauts).toHaveLength(0);
    expect(r.protegees).toBe(1);
  });
});

describe("auditerSql — pieges que l'audit doit tenir", () => {
  it("une policy sur une table SANS RLS est inerte, et signalee comme telle", () => {
    // Postgres ignore silencieusement les policies quand RLS n'est pas activee.
    // L'intention est ecrite dans le SQL ; la protection n'existe pas.
    const r = auditerSql([
      {
        nom: "schema.sql",
        sql: `create table public.materiaux (id uuid);
          create policy "materiaux own" on public.materiaux for all
            using (auth.uid() = artisan_id);`,
      },
    ]);
    expect(r.defauts).toHaveLength(1);
    expect(r.defauts[0].motif).toContain("Postgres les ignore");
    expect(r.protegees).toBe(0);
  });

  it("respecte l'ordre : une policy supprimee ensuite ne compte plus", () => {
    const r = auditerSql([
      { nom: "schema.sql", sql: `create table public.devis (id uuid);\n${RLS}
        create policy "ouverte" on public.devis for select using (share_token is not null);` },
      { nom: "008.sql", sql: `drop policy if exists "ouverte" on public.devis;` },
    ]);
    expect(r.defauts).toHaveLength(0);
  });

  it("respecte l'ordre inverse : une policy recreee apres coup compte de nouveau", () => {
    const r = auditerSql([
      { nom: "schema.sql", sql: `create table public.devis (id uuid);\n${RLS}
        create policy "ouverte" on public.devis for select using (auth.uid() = artisan_id);` },
      { nom: "002.sql", sql: `drop policy if exists "ouverte" on public.devis;
        create policy "ouverte" on public.devis for select using (share_token is not null);` },
    ]);
    expect(r.defauts).toHaveLength(1);
    expect(r.defauts[0].fichier).toBe("002.sql");
  });

  it("lit un predicat imbrique jusqu'a sa vraie parenthese fermante", () => {
    // `[^)]*` se serait arrete a la premiere fermante, sur un predicat tronque
    // dont l'audit aurait conclu n'importe quoi.
    const r = auditerSql([
      {
        nom: "001.sql",
        sql: `create table public.devis_versions (id uuid);
          alter table public.devis_versions enable row level security;
          create policy "devis_versions own" on public.devis_versions for all
            using (
              exists (
                select 1 from public.devis d
                where d.id = devis_versions.devis_id
                  and d.artisan_id = auth.uid()
              )
            );`,
      },
    ]);
    expect(r.defauts).toHaveLength(0);
  });

  it("accepte un rattachement porte par le seul with check", () => {
    const r = auditerSql([
      {
        nom: "005.sql",
        sql: `create table public.factures (id uuid);
          alter table public.factures enable row level security;
          create policy "factures_owner_all" on public.factures
            for all using (true) with check (auth.uid() = artisan_id);`,
      },
    ]);
    expect(r.defauts).toHaveLength(0);
  });

  it("ne se laisse pas berner par une policy citee dans un commentaire", () => {
    const r = auditerSql([
      {
        nom: "schema.sql",
        sql: `create table public.devis (id uuid);\n${RLS}
          -- create policy "fantome" on public.devis for select using (true);
          create policy "devis own" on public.devis for all using (auth.uid() = artisan_id);`,
      },
    ]);
    expect(r.defauts).toHaveLength(0);
    expect([...r.tables[0].policies.keys()]).toEqual(["devis own"]);
  });

  it("relaie une ouverture explicitement assumee au lieu de la refuser", () => {
    const r = auditerSql([
      {
        nom: "schema.sql",
        sql: `create table public.tarifs_publics (id uuid);
          alter table public.tarifs_publics enable row level security;
          -- rls-audit: ouverture assumee — bareme public, aucune donnee nominative
          create policy "tarifs lisibles" on public.tarifs_publics for select using (true);`,
      },
    ]);
    expect(r.defauts).toHaveLength(0);
    expect(r.ouverturesAssumees).toHaveLength(1);
    expect(r.ouverturesAssumees[0].raison).toContain("bareme public");
  });
});
