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

-- ── RLS : lecture publique d'un devis valide par token ────────────────────────
-- La consultation/réponse publique passe côté serveur par le client service_role
-- (cf. lib/supabase/admin.ts), mais on garantit malgré tout une policy de lecture
-- restreinte au token non expiré pour tout accès anon éventuel.
do $$
begin
  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'devis'
      and policyname = 'devis public read by token'
  ) then
    drop policy "devis public read by token" on public.devis;
  end if;

  create policy "devis public read by token" on public.devis
    for select
    using (
      share_token is not null
      and (share_expires_at is null or share_expires_at > now())
    );
end $$;

-- ── Statuts autorisés (contrainte douce documentée) ───────────────────────────
-- brouillon → envoye → accepte | refuse
comment on column public.devis.statut is
  'Cycle de vie : brouillon | envoye | accepte | refuse';
comment on column public.devis.signature_client is
  'Nom complet saisi par le client valant « Bon pour accord » (art. 1367 Code civil).';
