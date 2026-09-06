-- ══════════════════════════════════════════════════════════════════════
--  1minpro — base de données complète, à coller dans le SQL Editor.
--
--  FICHIER GÉNÉRÉ. Ne pas le modifier à la main : toute retouche serait
--  perdue à la prochaine exécution de `npm run sql:consolide`, et un test
--  échoue s'il ne correspond plus aux migrations.
--
--  Contient les 10 migrations de supabase/migrations/, dans l'ordre.
--  Toutes sont rejouables : l'exécuter deux fois n'abîme rien.
--
--  Après exécution, vérifier dans le même éditeur (doit rendre 11, 1, 1) :
--    select count(*) from information_schema.tables
--     where table_schema='public' and table_name in ('profiles','clients',
--       'devis','devis_versions','devis_compteurs','prestations_catalogue',
--       'materiaux','agent_runs','factures','facture_compteurs',
--       'prix_observations');
--    select count(*) from information_schema.columns
--     where table_name='profiles' and column_name='tva_intra';
--    select count(*) from pg_trigger where tgname='on_auth_user_created';
-- ══════════════════════════════════════════════════════════════════════

-- ──────────────────────────────────────────────────────────────────────
-- 000_schema_initial.sql
-- ──────────────────────────────────────────────────────────────────────

-- 000 — schéma initial.
--
-- Ce fichier vivait à côté des migrations (`supabase/schema.sql`), donc
-- `supabase db push` ne l'appliquait JAMAIS : sur un projet neuf, les migrations
-- 001→008 partaient sur une base sans tables et échouaient en cascade. Le
-- constat a été fait le 2026-09-05, alors que la production tournait sans base
-- depuis onze jours — exactement le moment où une remise en service doit être
-- simple. Numéroté 000, il s'applique le premier, comme les autres.
--
-- Rejouable, comme 001 et 005 : une migration qui casse à mi-parcours laisse un
-- état partiel, et c'est en situation de panne qu'on la relance.

-- Activer pgcrypto pour gen_random_uuid
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  metier text,
  raison_sociale text,
  siret text,
  ville text,
  telephone text,
  email_pro text,
  logo_url text,
  signature_email text,
  mentions_legales jsonb default '[]'::jsonb,
  marge_default numeric default 30,
  tva_default numeric default 10,
  abonnement_status text default 'trial',
  stripe_customer_id text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.profiles(id) on delete cascade,
  nom text not null,
  email text,
  telephone text,
  adresse text,
  notes text,
  created_at timestamptz default now()
);
create index if not exists clients_artisan_id_idx on public.clients(artisan_id);

create table if not exists public.devis (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  numero text not null,
  statut text default 'brouillon',
  contenu jsonb not null,
  total_ht numeric,
  total_ttc numeric,
  share_token text unique,
  share_expires_at timestamptz,
  envoye_le timestamptz,
  accepte_le timestamptz,
  refuse_le timestamptz,
  signature_client text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists devis_artisan_id_idx on public.devis(artisan_id);
create index if not exists devis_share_token_idx on public.devis(share_token) where share_token is not null;

create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid references public.profiles(id) on delete set null,
  devis_id uuid references public.devis(id) on delete set null,
  mode text not null,
  model text,
  input_tokens int,
  output_tokens int,
  duration_ms int,
  status text,
  error_message text,
  created_at timestamptz default now()
);
create index if not exists agent_runs_artisan_created_idx on public.agent_runs(artisan_id, created_at desc);

-- RLS
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.devis enable row level security;
alter table public.agent_runs enable row level security;

drop policy if exists "profiles self" on public.profiles;
create policy "profiles self" on public.profiles for all
  using (auth.uid() = id);

drop policy if exists "clients own" on public.clients;
create policy "clients own" on public.clients for all
  using (auth.uid() = artisan_id);

drop policy if exists "devis own" on public.devis;
create policy "devis own" on public.devis for all
  using (auth.uid() = artisan_id);

-- Devis partages via share_token : AUCUNE policy anonyme, deliberement.
--
-- Une policy a existe ici. Son predicat etait `share_token is not null and
-- (share_expires_at is null or share_expires_at > now())`, cense la « restreindre
-- au token ». Un `using` RLS filtre des LIGNES : il n'exige rien de l'appelant.
-- Toute ligne portant un token non expire devenait donc lisible par quiconque
-- presente la cle `anon` — publique par conception — et, les policies permissives
-- se cumulant par OU, par tout artisan authentifie sur les devis des autres.
-- Supprimee par migrations/008_rls_partage_public.sql. NE PAS LA RECREER.
--
-- La consultation publique passe par le client service_role
-- (src/lib/supabase/admin.ts), qui contourne RLS et verifie lui-meme la
-- correspondance EXACTE du token, l'expiration et le statut.

drop policy if exists "agent_runs own" on public.agent_runs;
create policy "agent_runs own" on public.agent_runs for all
  using (auth.uid() = artisan_id);

-- Auto-create profile à chaque signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email_pro) values (new.id, new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ──────────────────────────────────────────────────────────────────────
-- 001_plaquiste_module.sql
-- ──────────────────────────────────────────────────────────────────────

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


-- ──────────────────────────────────────────────────────────────────────
-- 002_sharing_acceptance.sql
-- ──────────────────────────────────────────────────────────────────────

-- ============================================================
-- Migration 002 — Partage & acceptation de devis
-- Idempotente : peut être ré-exécutée sans danger.
-- Sécurise la boucle « envoyer → consulter → accepter/refuser ».
-- ============================================================

-- ── Colonnes de partage / signature sur `devis` ───────────────────────────────
-- Définies à l'origine dans schema.sql, ré-assurées ici par défense en profondeur
-- (cas où une base aurait été créée avant l'ajout de ces colonnes).
alter table public.devis
  add column if not exists share_token       text,
  add column if not exists share_expires_at  timestamptz,
  add column if not exists envoye_le          timestamptz,
  add column if not exists accepte_le         timestamptz,
  add column if not exists refuse_le          timestamptz,
  add column if not exists signature_client   text;

-- Unicité du token de partage (ignore les NULL)
create unique index if not exists devis_share_token_unique
  on public.devis (share_token)
  where share_token is not null;

-- Recherche rapide par statut pour le tableau de bord artisan
create index if not exists devis_artisan_statut_idx
  on public.devis (artisan_id, statut);

-- ── RLS : AUCUNE policy de lecture publique — création retirée ────────────────
--
-- Cette migration créait ici « devis public read by token », avec ce prédicat :
--
--   using (share_token is not null
--          and (share_expires_at is null or share_expires_at > now()))
--
-- Le commentaire d'origine la disait « restreinte au token non expiré ». Elle ne
-- comparait AUCUN token. Un `using` RLS filtre des LIGNES : il n'exige rien de
-- l'appelant. Toute ligne portant un token valide devenait donc lisible par
-- quiconque présente la clé `anon` — publique par conception — et, les policies
-- permissives se cumulant par OU, par tout artisan sur les devis des autres.
--
-- `008_rls_partage_public.sql` la supprime. La création est retirée d'ICI parce
-- qu'une migration s'applique aussi sur des bases NEUVES : la laisser rouvrait
-- la faille entre 002 et 008, c'est-à-dire pendant toute une remise en service.
-- 008 reste en place — sans effet sur une base qui n'a jamais eu la policy, il
-- protège celles où elle avait déjà été créée.
--
-- La consultation publique passe par le client service_role
-- (src/lib/supabase/admin.ts), qui contourne RLS et vérifie lui-même la
-- correspondance EXACTE du token, l'expiration et le statut. NE PAS LA RECRÉER.

-- ── Statuts autorisés (contrainte douce documentée) ───────────────────────────
-- brouillon → envoye → accepte | refuse
comment on column public.devis.statut is
  'Cycle de vie : brouillon | envoye | accepte | refuse';
comment on column public.devis.signature_client is
  'Nom complet saisi par le client valant « Bon pour accord » (art. 1367 Code civil).';


-- ──────────────────────────────────────────────────────────────────────
-- 003_stripe_subscription.sql
-- ──────────────────────────────────────────────────────────────────────

-- ============================================================
-- Migration 003 — Abonnement Stripe
-- Idempotente. Complete les colonnes de facturation sur profiles.
-- `abonnement_status` et `stripe_customer_id` existent deja (schema.sql).
-- ============================================================

alter table public.profiles
  add column if not exists stripe_subscription_id     text,
  add column if not exists subscription_period_end    timestamptz,
  add column if not exists subscription_updated_at     timestamptz;

-- Recherche rapide par client/abonnement Stripe (webhooks)
create index if not exists profiles_stripe_customer_idx
  on public.profiles (stripe_customer_id)
  where stripe_customer_id is not null;

create index if not exists profiles_stripe_subscription_idx
  on public.profiles (stripe_subscription_id)
  where stripe_subscription_id is not null;

comment on column public.profiles.abonnement_status is
  'Cycle de vie abonnement : trial | active | past_due | canceled';


-- ──────────────────────────────────────────────────────────────────────
-- 004_relances.sql
-- ──────────────────────────────────────────────────────────────────────

-- 004_relances.sql — Relances automatiques des devis envoyés sans réponse.
--
-- Un cron quotidien (/api/cron/relances) relance par email les devis au statut
-- « envoye » restés sans réponse, dans la limite de RELANCE_MAX relances espacées
-- de RELANCE_DELAI_JOURS. Ces deux colonnes portent l'état d'idempotence.

alter table public.devis
  add column if not exists relances_count int not null default 0,
  add column if not exists derniere_relance_le timestamptz;

-- Balayage quotidien : devis envoyés, partageables, sous le plafond de relances.
create index if not exists devis_relance_idx
  on public.devis (statut, envoye_le)
  where share_token is not null;


-- ──────────────────────────────────────────────────────────────────────
-- 005_facturation.sql
-- ──────────────────────────────────────────────────────────────────────

-- ⚠️ REJOUABLE. Chaque objet est precede d'une garde (`if not exists` ou
-- `drop ... if exists`). Raison : les migrations de ce depot sont appliquees A
-- LA MAIN, en collant le SQL dans le SQL Editor de Supabase. Une migration qui
-- echoue a mi-parcours parce qu'une policy existe deja laisse un etat partiel,
-- et il n'y a pas de table de suivi pour dire ou l'on en etait.
-- `node scripts/db-local.mjs --rejouer` verifie cette propriete.

-- 005_facturation.sql — Facturation (acompte / solde / avoir).
--
-- Contraintes légales encodées ici :
--   • numérotation séquentielle continue, sans trou, par artisan et par année ;
--   • facture immuable une fois émise (correction = avoir, jamais suppression).

create table if not exists public.factures (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  devis_id uuid references public.devis(id) on delete set null,

  numero text,                       -- null tant que brouillon ; attribué à l'émission
  type text not null default 'solde'
    check (type in ('acompte', 'situation', 'solde', 'avoir')),
  statut text not null default 'brouillon'
    check (statut in ('brouillon', 'emise', 'payee', 'annulee')),

  contenu jsonb not null,            -- snapshot immuable des lignes à l'émission
  total_ht  numeric not null default 0,
  total_tva numeric not null default 0,
  total_ttc numeric not null default 0,

  acompte_pct numeric,               -- renseigné si type = 'acompte'
  net_a_payer_ttc numeric,           -- solde : total - acomptes déjà facturés
  facture_parent_id uuid references public.factures(id) on delete set null,

  emise_le timestamptz,
  payee_le timestamptz,
  date_echeance timestamptz,
  mode_paiement text,

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists factures_artisan_id_created_at_idx on public.factures(artisan_id, created_at desc);
create index if not exists factures_devis_id_idx on public.factures(devis_id);
-- Un numéro attribué est unique par artisan (les brouillons sans numéro sont exclus).
create unique index if not exists factures_numero_unique
  on public.factures(artisan_id, numero) where numero is not null;

-- Compteur séquentiel : une ligne par (artisan, année).
create table if not exists public.facture_compteurs (
  artisan_id uuid not null references public.profiles(id) on delete cascade,
  annee int not null,
  dernier_numero int not null default 0,
  primary key (artisan_id, annee)
);

-- ── Numérotation atomique et sans trou ──────────────────────────────────────
-- Verrou de ligne via INSERT ... ON CONFLICT DO UPDATE → sûr en concurrence.
-- security definer pour écrire le compteur (RLS bloque l'accès direct), mais
-- borné à l'artisan authentifié.
create or replace function public.next_facture_numero(p_artisan uuid, p_annee int)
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

  insert into public.facture_compteurs (artisan_id, annee, dernier_numero)
    values (p_artisan, p_annee, 1)
  on conflict (artisan_id, annee)
    do update set dernier_numero = facture_compteurs.dernier_numero + 1
  returning dernier_numero into v_seq;

  return 'FAC-' || p_annee || '-' || lpad(v_seq::text, 4, '0');
end;
$$;

-- ── Immuabilité d'une facture émise ─────────────────────────────────────────
-- Une fois hors 'brouillon', numéro/contenu/type/montants sont figés. Seuls le
-- statut et les champs de paiement peuvent évoluer (payée, annulée par avoir).
create or replace function public.factures_immutable()
returns trigger
language plpgsql
as $$
begin
  if old.statut <> 'brouillon' then
    if new.numero    is distinct from old.numero
       or new.contenu   is distinct from old.contenu
       or new.type      is distinct from old.type
       or new.total_ht  is distinct from old.total_ht
       or new.total_tva is distinct from old.total_tva
       or new.total_ttc is distinct from old.total_ttc then
      raise exception 'Facture % émise : contenu immuable — émettre un avoir.', old.id;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists factures_immutable_trg on public.factures;
create trigger factures_immutable_trg
  before update on public.factures
  for each row execute function public.factures_immutable();

-- ── RLS ─────────────────────────────────────────────────────────────────────
alter table public.factures enable row level security;
drop policy if exists "factures_owner_all" on public.factures;
create policy "factures_owner_all" on public.factures
  for all using (auth.uid() = artisan_id) with check (auth.uid() = artisan_id);

alter table public.facture_compteurs enable row level security;
-- Aucune policy d'accès direct : le compteur n'est manipulé que par
-- next_facture_numero() (security definer).


-- ──────────────────────────────────────────────────────────────────────
-- 006_prix_observations.sql
-- ──────────────────────────────────────────────────────────────────────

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


-- ──────────────────────────────────────────────────────────────────────
-- 007_devis_numerotation.sql
-- ──────────────────────────────────────────────────────────────────────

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


-- ──────────────────────────────────────────────────────────────────────
-- 008_rls_partage_public.sql
-- ──────────────────────────────────────────────────────────────────────

-- ═══════════════════════════════════════════════════════════════════════════
-- 008 — Fermer la lecture publique non contrainte de `public.devis`
-- ═══════════════════════════════════════════════════════════════════════════
--
-- CE QUE CETTE MIGRATION CORRIGE
--
-- `schema.sql` puis `002_sharing_acceptance.sql` créaient cette policy :
--
--   create policy "devis public read by token" on public.devis for select
--     using (share_token is not null
--            and (share_expires_at is null or share_expires_at > now()));
--
-- Son commentaire annonçait « restreinte au token non expiré ». Le prédicat ne
-- compare AUCUN token.
--
-- Un `using` RLS est un filtre de LIGNES : il décide quelles lignes sont
-- visibles, il n'exige rien de l'appelant. Le prédicat ci-dessus est vrai pour
-- toute ligne portant un `share_token` non expiré — donc pour tout le monde,
-- identiquement. Conséquences, toutes deux réelles :
--
--   1. la clé `anon` est PUBLIQUE par conception (elle part dans le bundle
--      navigateur). Quiconque la lit peut interroger PostgREST directement et
--      recevoir TOUS les devis partagés de TOUS les artisans ;
--   2. les policies permissives se cumulent par OU : un artisan authentifié
--      lisait donc aussi les devis partagés de ses confrères.
--
-- Contenu concerné : identité et coordonnées du client final, adresse du
-- chantier, contenu chiffré du devis, signature. Croisé entre artisans.
--
-- POURQUOI LA SUPPRIMER PLUTÔT QUE LA CORRIGER
--
-- Parce qu'aucun accès légitime n'en dépend. Les quatre lectures publiques par
-- `share_token` passent toutes par le client service_role
-- (`src/lib/supabase/admin.ts`), qui contourne RLS par construction :
--
--   src/app/(public)/devis/[token]/page.tsx
--   src/app/(public)/devis/[token]/_actions/respond.ts
--   src/app/api/public/devis/[token]/pdf/route.ts
--   src/app/api/cron/relances/route.ts
--
-- et aucun `.from()` n'est émis depuis le navigateur : le client browser ne
-- sert qu'à l'authentification. La sécurité du partage reste ce qu'elle a
-- toujours été côté serveur — correspondance EXACTE du token, expiration,
-- statut — c'est-à-dire une vérification qui, elle, exige de connaître le token.
--
-- Une policy « corrigée » aurait supposé de faire porter le token par la
-- requête anonyme (`current_setting`), ajoutant une seconde voie d'accès à
-- maintenir pour un besoin qui n'existe pas.
--
-- Après cette migration, le rôle `anon` ne lit plus aucune ligne de `devis` :
-- RLS reste active, et la seule policy restante (`devis own`) exige
-- `auth.uid() = artisan_id`, qui est NULL pour un appelant anonyme.
--
-- Idempotente : la rejouer ne change rien.
-- ═══════════════════════════════════════════════════════════════════════════

drop policy if exists "devis public read by token" on public.devis;

-- Ceinture et bretelles : RLS doit rester active sur `devis`. Une policy
-- supprimée sur une table dont RLS serait désactivée ne protégerait rien.
alter table public.devis enable row level security;

do $$
begin
  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename  = 'devis'
      and policyname = 'devis public read by token'
  ) then
    raise exception 'La policy de lecture publique non contrainte est toujours presente sur public.devis';
  end if;
end $$;


-- ──────────────────────────────────────────────────────────────────────
-- 009_profil_tva_intra.sql
-- ──────────────────────────────────────────────────────────────────────

-- 009 — numéro de TVA intracommunautaire de l'artisan.
--
-- POURQUOI CETTE COLONNE MANQUAIT ET CE QUE ÇA CASSAIT.
--
-- `/api/factures/[id]/pdf` demandait `tva_intra` dans son `select`. La colonne
-- n'a jamais existé : PostgREST renvoyait donc une erreur, et la route rendait
-- « Tes informations n'ont pas pu être chargées ». Autrement dit **aucune
-- facture ne pouvait être imprimée en PDF**, jamais, depuis l'origine.
--
-- Le défaut n'a été vu qu'en générant une facture pour de vrai (2026-09-05).
-- Il était d'autant plus discret que la route échoue POLIMENT : le garde-fou
-- « profil illisible » ajouté en #108 transformait le plantage en message
-- rassurant, ce qui rendait la panne plus difficile à distinguer d'un incident
-- passager.
--
-- La mention est obligatoire sur une facture pour un assujetti à la TVA
-- (art. 242 nonies A du CGI) : la bonne réponse est d'ajouter la colonne, pas
-- de retirer le champ de la requête.

alter table public.profiles
  add column if not exists tva_intra text;

comment on column public.profiles.tva_intra is
  'Numéro de TVA intracommunautaire (ex. FR12345678901). Mention obligatoire sur les factures d''un assujetti — art. 242 nonies A du CGI. Facultatif pour un artisan en franchise en base.';
