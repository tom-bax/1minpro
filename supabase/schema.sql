-- Activer pgcrypto pour gen_random_uuid
create extension if not exists pgcrypto;

create table public.profiles (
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

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.profiles(id) on delete cascade,
  nom text not null,
  email text,
  telephone text,
  adresse text,
  notes text,
  created_at timestamptz default now()
);
create index on public.clients(artisan_id);

create table public.devis (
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
create index on public.devis(artisan_id);
create index on public.devis(share_token) where share_token is not null;

create table public.agent_runs (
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
create index on public.agent_runs(artisan_id, created_at desc);

-- RLS
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.devis enable row level security;
alter table public.agent_runs enable row level security;

create policy "profiles self" on public.profiles for all
  using (auth.uid() = id);

create policy "clients own" on public.clients for all
  using (auth.uid() = artisan_id);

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

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
