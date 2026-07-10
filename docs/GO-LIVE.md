# 🚀 Go-live 1minpro — checklist pas-à-pas (~15 min)

Ce guide fait passer `master` (vert, CI OK) à **prod fonctionnelle**. Les étapes 1-2
sont **manuelles** (elles touchent la base et les secrets prod — hors périmètre agent).

> Réf. : périmètre & Definition of Done → [`../SPEC.md`](../SPEC.md) · détail migrations/env → [`DEPLOYMENT.md`](DEPLOYMENT.md).

---

## 1. Migrations Supabase (⚠️ une seule fois)

Dashboard Supabase → **SQL Editor → New query** → coller le bloc ci-dessous → **Run**.
Scripts idempotents sauf **005** (`create table`/`create trigger` sans garde) : **ne lance 005 qu'une fois**.

```sql
-- 004 — relances
alter table public.devis
  add column if not exists relances_count int not null default 0,
  add column if not exists derniere_relance_le timestamptz;
create index if not exists devis_relance_idx
  on public.devis (statut, envoye_le) where share_token is not null;

-- 005 — facturation (PREMIER PASSAGE UNIQUEMENT)
create table public.factures (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  devis_id uuid references public.devis(id) on delete set null,
  numero text,
  type text not null default 'solde' check (type in ('acompte','situation','solde','avoir')),
  statut text not null default 'brouillon' check (statut in ('brouillon','emise','payee','annulee')),
  contenu jsonb not null,
  total_ht numeric not null default 0, total_tva numeric not null default 0, total_ttc numeric not null default 0,
  acompte_pct numeric, net_a_payer_ttc numeric,
  facture_parent_id uuid references public.factures(id) on delete set null,
  emise_le timestamptz, payee_le timestamptz, date_echeance timestamptz, mode_paiement text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create index on public.factures(artisan_id, created_at desc);
create index on public.factures(devis_id);
create unique index factures_numero_unique on public.factures(artisan_id, numero) where numero is not null;

create table public.facture_compteurs (
  artisan_id uuid not null references public.profiles(id) on delete cascade,
  annee int not null, dernier_numero int not null default 0,
  primary key (artisan_id, annee)
);

create or replace function public.next_facture_numero(p_artisan uuid, p_annee int)
returns text language plpgsql security definer set search_path = public as $$
declare v_seq int;
begin
  if auth.uid() is null or auth.uid() <> p_artisan then
    raise exception 'Numérotation refusée : artisan non autorisé.';
  end if;
  insert into public.facture_compteurs (artisan_id, annee, dernier_numero)
    values (p_artisan, p_annee, 1)
  on conflict (artisan_id, annee) do update set dernier_numero = facture_compteurs.dernier_numero + 1
  returning dernier_numero into v_seq;
  return 'FAC-' || p_annee || '-' || lpad(v_seq::text, 4, '0');
end; $$;

create or replace function public.factures_immutable()
returns trigger language plpgsql as $$
begin
  if old.statut <> 'brouillon' then
    if new.numero is distinct from old.numero or new.contenu is distinct from old.contenu
       or new.type is distinct from old.type or new.total_ht is distinct from old.total_ht
       or new.total_tva is distinct from old.total_tva or new.total_ttc is distinct from old.total_ttc then
      raise exception 'Facture % émise : contenu immuable — émettre un avoir.', old.id;
    end if;
  end if;
  new.updated_at := now();
  return new;
end; $$;
create trigger factures_immutable_trg before update on public.factures
  for each row execute function public.factures_immutable();

alter table public.factures enable row level security;
create policy "factures_owner_all" on public.factures
  for all using (auth.uid() = artisan_id) with check (auth.uid() = artisan_id);
alter table public.facture_compteurs enable row level security;

-- 006 — observations de prix (carburant du flywheel « TES prix »)
create table if not exists public.prix_observations (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.profiles(id) on delete cascade,
  devis_id uuid references public.devis(id) on delete set null,
  description text not null, description_norm text not null,
  unite text not null, quantite numeric not null, tva numeric not null,
  prix_unitaire_ht numeric not null, prix_ia_ht numeric,
  edite boolean not null default false, ecart_pct numeric,
  source text not null default 'generation' check (source in ('generation','edit_manuel','edit_ia')),
  created_at timestamptz default now()
);
create index if not exists prix_observations_ouvrage_idx on public.prix_observations (artisan_id, description_norm);
create index if not exists prix_observations_recent_idx on public.prix_observations (artisan_id, created_at desc);
create index if not exists prix_observations_devis_idx on public.prix_observations (devis_id);
alter table public.prix_observations enable row level security;
drop policy if exists "prix_observations own" on public.prix_observations;
create policy "prix_observations own" on public.prix_observations
  for all using (auth.uid() = artisan_id) with check (auth.uid() = artisan_id);
```

Vérification (doit renvoyer **2 / 3 / 1** lignes) :
```sql
select column_name from information_schema.columns
  where table_name='devis' and column_name in ('relances_count','derniere_relance_le');            -- 2
select table_name from information_schema.tables where table_schema='public'
  and table_name in ('factures','facture_compteurs','prix_observations');                          -- 3
select routine_name from information_schema.routines where routine_name='next_facture_numero';     -- 1
```

---

## 2. Variables d'environnement Vercel

**Settings → Environment Variables** (Production). Requises déjà en place normalement :
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`.

À ajouter pour activer les features livrées (chacune est **skip-gracieux** : absente = feature off, jamais de crash) :

| Variable | Débloque |
|---|---|
| `CRON_SECRET` | Relances automatiques (`/api/cron/relances`) + vérifier **Settings → Cron Jobs** ≥ 1/jour |
| `SENTRY_DSN` | Monitoring erreurs serveur/cron |
| `NEXT_PUBLIC_SENTRY_DSN` | Monitoring erreurs navigateur (souvent le même DSN) |

Optionnel (source maps Sentry) : `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`.

→ **Redéployer** après ajout (Deployments → Redeploy).

---

## 3. Déploiement

Le push sur `master` déclenche le déploiement Vercel. Si l'auto-deploy est désactivé
(les checks PR montrent « Canceled »), lancer un **Redeploy** manuel du dernier commit `master`.

---

## 4. Smoke-test end-to-end (valide la Definition of Done)

Sur l'URL de prod (ou une preview avec les vrais env), en compte **neuf** :

- [ ] **Signup** (email ou Google) → à la 1ʳᵉ connexion, redirection auto vers **`/app/demarrer`** (first-run).
- [ ] **Étape 1 — taux horaire** : `/app/profil` → renseigner le taux → enregistrer.
- [ ] **Étape 2 — import prix** : `/app/prestations` → coller une grille tarifaire → « Analyser » → vérifier la table de revue → « Ajouter au catalogue ».
- [ ] **Étape 3 — devis calibré** : `/app/devis/nouveau` → le bandeau « prix non configurés » a **disparu** → décrire un chantier → générer → **vérifier que les prix du devis = tes prix importés** (pas des tarifs génériques). ✅ *c'est le wedge*
- [ ] **Envoi** : ouvrir le devis → « Envoyer » (email Resend si configuré, sinon lien public).
- [ ] **Signature client** : ouvrir `/devis/[token]` en navigation privée → accepter/refuser → le statut se met à jour côté artisan.
- [ ] **Facture** (nécessite migration 005) : sur un devis accepté → « Facturer » → PDF généré.
- [ ] **Dashboard** : `/app` affiche les 4 stats + l'indicateur « Prix corrigés vs l'IA » (nécessite migration 006 pour se remplir).
- [ ] **Sentry** (si DSN) : provoquer une erreur → elle remonte sous ~1 min.

---

## 5. Rollback

- **Code** : `git revert <sha>` du commit fautif sur `master` → redeploy (Vercel garde aussi l'historique des déploiements → « Promote » un ancien build).
- **Migrations** : pas de rollback auto. Les tables ajoutées sont neuves (aucune donnée existante impactée) ; en cas de souci, `drop table` ciblé possible tant qu'aucune facture n'a été émise.
