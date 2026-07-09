-- 006_prix_observations.sql — Observations de prix (carburant du flywheel « TES prix »).
--
-- À chaque devis sauvegardé, on enregistre une ligne par ouvrage :
--   • prix_unitaire_ht = prix VALIDÉ par l'artisan (= ses prix réels) ;
--   • prix_ia_ht       = prix PROPOSÉ par l'IA (null si le devis ne vient pas d'une génération) ;
--   • edite / ecart_pct = signal de calibrage (« taux d'édition des prix »).
--
-- But : accumuler dès aujourd'hui l'historique structuré des prix par artisan et
-- par ouvrage, pour (1) mesurer si le modèle s'améliore (Pari 2 — rétention/flywheel)
-- et (2) calibrer plus tard la génération sur les prix réels. Collecter ce carburant
-- est bon marché maintenant et coûteux à reconstruire après coup.
--
-- Script idempotent (ré-exécutable) : SQL Editor du dashboard Supabase.

create table if not exists public.prix_observations (
  id                 uuid        primary key default gen_random_uuid(),
  artisan_id         uuid        not null references public.profiles(id) on delete cascade,
  devis_id           uuid        references public.devis(id) on delete set null,

  -- Libellé de l'ouvrage, tel que saisi + forme normalisée pour le regroupement.
  description        text        not null,
  description_norm   text        not null,
  unite              text        not null,
  quantite           numeric     not null,
  tva                numeric     not null,

  prix_unitaire_ht   numeric     not null,   -- prix validé par l'artisan (TES prix)
  prix_ia_ht         numeric,                -- prix proposé par l'IA (null si hors génération)
  edite              boolean     not null default false,  -- validé ≠ proposé
  ecart_pct          numeric,                -- (validé − proposé) / proposé × 100

  source             text        not null default 'generation'
    check (source in ('generation', 'edit_manuel', 'edit_ia')),

  created_at         timestamptz default now()
);

-- Regrouper l'historique d'un ouvrage pour un artisan (calibrage futur).
create index if not exists prix_observations_ouvrage_idx
  on public.prix_observations (artisan_id, description_norm);
-- Fenêtres temporelles (taux d'édition récent, tendance du calibrage).
create index if not exists prix_observations_recent_idx
  on public.prix_observations (artisan_id, created_at desc);
create index if not exists prix_observations_devis_idx
  on public.prix_observations (devis_id);

-- ── RLS : chaque artisan ne voit que ses propres observations ────────────────
alter table public.prix_observations enable row level security;
drop policy if exists "prix_observations own" on public.prix_observations;
create policy "prix_observations own" on public.prix_observations
  for all using (auth.uid() = artisan_id) with check (auth.uid() = artisan_id);
