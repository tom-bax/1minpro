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
