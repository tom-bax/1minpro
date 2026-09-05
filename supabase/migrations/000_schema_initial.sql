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
