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
