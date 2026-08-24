-- ⚠️ REJOUABLE. Chaque objet est precede d'une garde (`if not exists` ou
-- `drop ... if exists`). Raison : les migrations de ce depot sont appliquees A
-- LA MAIN, en collant le SQL dans le SQL Editor de Supabase. Une migration qui
-- echoue a mi-parcours parce qu'une policy existe deja laisse un etat partiel,
-- et il n'y a pas de table de suivi pour dire ou l'on en etait.
-- `node scripts/db-local.mjs --rejouer` verifie cette propriete.

-- ============================================================
-- Migration 001 — Module Plaquiste
-- Ajoute les tables et colonnes nécessaires au module plaquisterie.
-- Appliquer APRÈS schema.sql initial.
-- ============================================================

-- ── Enrichissement de profiles ────────────────────────────────────────────────
-- Champs métier génériques (utiles pour tous les artisans à terme)
alter table public.profiles
  add column if not exists taux_horaire          numeric,
  add column if not exists marge_materiaux_pct   numeric        default 20,
  add column if not exists adresse_complete       text,
  add column if not exists code_postal            text,
  add column if not exists zone_intervention      jsonb          default '{}'::jsonb,
  -- Juridique / assurances
  add column if not exists certifications         jsonb          default '[]'::jsonb,
  add column if not exists assurance_decennale    jsonb          default '{}'::jsonb,
  add column if not exists mediateur_nom          text,
  add column if not exists mediateur_url          text,
  -- Conditions de paiement (déjà dans tarifs-horaires.json artisan)
  add column if not exists acompte_pct            numeric        default 30,
  add column if not exists delai_paiement_jours   int            default 30;

-- ── Catalogue de prestations ──────────────────────────────────────────────────
-- Une prestation = un poste de devis type (ex: "Pose placo BA13 m²")
create table if not exists public.prestations_catalogue (
  id                      uuid        primary key default gen_random_uuid(),
  artisan_id              uuid        not null references public.profiles(id) on delete cascade,
  nom                     text        not null,
  categorie               text,
  description             text,
  unite                   text        not null default 'm²',
  -- Temps de travail réel de l'artisan (calibré sur données historiques)
  temps_minutes_par_unite numeric,
  -- Prix MO calculé = taux_horaire × temps / 60 ; peut être forcé manuellement
  prix_mo_unitaire_ht     numeric,
  -- Liste des matériaux typiquement associés [{nom, quantite_par_unite}]
  materiaux_associes      jsonb       default '[]'::jsonb,
  actif                   boolean     default true,
  created_at              timestamptz default now(),
  updated_at              timestamptz default now()
);
create index if not exists prestations_catalogue_artisan_idx
  on public.prestations_catalogue(artisan_id);

-- ── Catalogue de matériaux / fournitures ──────────────────────────────────────
create table if not exists public.materiaux (
  id              uuid        primary key default gen_random_uuid(),
  artisan_id      uuid        not null references public.profiles(id) on delete cascade,
  nom             text        not null,
  categorie       text,
  fournisseur     text,
  reference       text,
  prix_achat_ht   numeric,
  unite           text        not null default 'm²',
  conditionnement text,
  actif           boolean     default true,
  created_at      timestamptz default now()
);
create index if not exists materiaux_artisan_idx
  on public.materiaux(artisan_id);

-- ── Versions de devis (chatbot IA + historique modifications) ────────────────
create table if not exists public.devis_versions (
  id                   uuid        primary key default gen_random_uuid(),
  devis_id             uuid        not null references public.devis(id) on delete cascade,
  version_num          int         not null,
  snapshot             jsonb       not null,   -- Copie complète du champ `contenu` du devis
  modified_by          text        not null default 'user',  -- 'user' | 'ai'
  modification_summary text,
  created_at           timestamptz default now(),
  unique (devis_id, version_num)
);
create index if not exists devis_versions_devis_idx
  on public.devis_versions(devis_id, version_num desc);

-- ── RLS ───────────────────────────────────────────────────────────────────────
alter table public.prestations_catalogue enable row level security;
alter table public.materiaux             enable row level security;
alter table public.devis_versions        enable row level security;

drop policy if exists "prestations own" on public.prestations_catalogue;
create policy "prestations own" on public.prestations_catalogue for all
  using (auth.uid() = artisan_id);

drop policy if exists "materiaux own" on public.materiaux;
create policy "materiaux own" on public.materiaux for all
  using (auth.uid() = artisan_id);

-- Les versions héritent des droits du devis parent
drop policy if exists "devis_versions own" on public.devis_versions;
create policy "devis_versions own" on public.devis_versions for all
  using (
    exists (
      select 1 from public.devis d
      where d.id = devis_versions.devis_id
        and d.artisan_id = auth.uid()
    )
  );

-- ── Trigger updated_at sur prestations_catalogue ──────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists prestations_catalogue_updated_at on public.prestations_catalogue;
create trigger prestations_catalogue_updated_at
  before update on public.prestations_catalogue
  for each row execute function public.set_updated_at();
