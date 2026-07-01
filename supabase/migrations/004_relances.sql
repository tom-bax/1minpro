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
