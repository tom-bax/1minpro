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
