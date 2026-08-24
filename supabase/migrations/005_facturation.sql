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
