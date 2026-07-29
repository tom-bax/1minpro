-- 007_devis_numerotation.sql — Numérotation atomique des devis.
--
-- POURQUOI. Le numéro de devis était calculé côté application :
--
--     count(*) sur devis  →  DEV-{année}-{count+1}
--
-- Deux enregistrements simultanés lisent le même compteur et produisent le même
-- numéro. Rien ne le rattrapait : contrairement aux factures (migration 005),
-- `devis.numero` n'avait AUCUNE contrainte d'unicité. Deux documents portant la
-- même référence pouvaient donc partir chez deux clients différents.
--
-- Ce script reproduit pour les devis ce que 005 fait pour les factures : un
-- compteur par (artisan, année) et une fonction atomique.
--
-- SÛR PAR CONSTRUCTION. L'index unique ne peut pas échouer sur des doublons
-- préexistants : l'étape 1 les renumérote d'abord. Aucune vérification manuelle
-- préalable n'est nécessaire.
--
-- Script IDEMPOTENT (ré-exécutable sans dommage) : SQL Editor du dashboard
-- Supabase. Sur une base sans doublon et déjà migrée, il ne change rien.

-- ── 1. Renumérotation des doublons préexistants ─────────────────────────────
-- Pour chaque groupe (artisan, numero) comptant plus d'une ligne, une seule
-- conserve son numéro. On garde en priorité celle qui est DÉJÀ PARTIE chez le
-- client (`envoye_le` renseigné) : son numéro circule, il ne doit pas bouger.
-- À défaut, la plus ancienne. Les autres reçoivent un numéro libre, au-delà du
-- maximum déjà utilisé pour cette année-là.
do $$
declare
  r record;
  v_max int;
  v_annee int;
begin
  for r in
    select d.id, d.artisan_id, d.numero
    from (
      select
        id, artisan_id, numero,
        row_number() over (
          partition by artisan_id, numero
          order by (envoye_le is null), created_at, id
        ) as rang
      from public.devis
      where numero is not null
    ) d
    where d.rang > 1
    order by d.artisan_id, d.numero, d.id
  loop
    -- Année portée par le numéro existant, à défaut l'année de création.
    v_annee := coalesce(
      nullif(regexp_replace(r.numero, '^DEV-(\d{4})-.*$', '\1'), r.numero)::int,
      extract(year from now())::int
    );

    select coalesce(max(nullif(regexp_replace(numero, '^DEV-\d{4}-(\d+)$', '\1'), numero)::int), 0)
      into v_max
      from public.devis
     where artisan_id = r.artisan_id
       and numero ~ ('^DEV-' || v_annee || '-\d+$');

    update public.devis
       set numero = 'DEV-' || v_annee || '-' || lpad((v_max + 1)::text, 3, '0')
     where id = r.id;
  end loop;
end $$;

-- ── 2. Compteur séquentiel : une ligne par (artisan, année) ─────────────────
create table if not exists public.devis_compteurs (
  artisan_id     uuid not null references public.profiles(id) on delete cascade,
  annee          int  not null,
  dernier_numero int  not null default 0,
  primary key (artisan_id, annee)
);

-- ── 3. Amorçage depuis l'existant ───────────────────────────────────────────
-- Sans cette étape, le compteur repartirait de 1 et entrerait en collision avec
-- les devis déjà numérotés. On l'aligne sur le plus grand numéro réellement
-- utilisé par cet artisan cette année-là.
insert into public.devis_compteurs (artisan_id, annee, dernier_numero)
select
  artisan_id,
  regexp_replace(numero, '^DEV-(\d{4})-\d+$', '\1')::int as annee,
  max(regexp_replace(numero, '^DEV-\d{4}-(\d+)$', '\1')::int) as dernier
from public.devis
where numero ~ '^DEV-\d{4}-\d+$'
group by artisan_id, 2
on conflict (artisan_id, annee) do update
  set dernier_numero = greatest(devis_compteurs.dernier_numero, excluded.dernier_numero);

-- ── 4. Unicité du numéro, par artisan ───────────────────────────────────────
-- Possible sans risque : l'étape 1 a supprimé les doublons.
create unique index if not exists devis_numero_unique
  on public.devis(artisan_id, numero) where numero is not null;

-- ── 5. Numérotation atomique ────────────────────────────────────────────────
-- Verrou de ligne via INSERT ... ON CONFLICT DO UPDATE → sûr en concurrence.
-- `security definer` pour écrire le compteur (RLS bloque l'accès direct), mais
-- borné à l'artisan authentifié — exactement comme next_facture_numero().
create or replace function public.next_devis_numero(p_artisan uuid, p_annee int)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seq int;
begin
  if auth.uid() is null or auth.uid() <> p_artisan then
    raise exception 'Numérotation refusée : artisan non autorisé.';
  end if;

  insert into public.devis_compteurs (artisan_id, annee, dernier_numero)
    values (p_artisan, p_annee, 1)
  on conflict (artisan_id, annee)
    do update set dernier_numero = devis_compteurs.dernier_numero + 1
  returning dernier_numero into v_seq;

  return 'DEV-' || p_annee || '-' || lpad(v_seq::text, 3, '0');
end;
$$;

-- ── 6. RLS ──────────────────────────────────────────────────────────────────
alter table public.devis_compteurs enable row level security;
-- Aucune policy d'accès direct : le compteur n'est manipulé que par
-- next_devis_numero() (security definer).
