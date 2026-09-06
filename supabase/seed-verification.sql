-- ═══════════════════════════════════════════════════════════════════════════
-- Jeu d'essai — UNIQUEMENT pour le socle Supabase LOCAL
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Posé par `node scripts/db-local.mjs --reinitialiser`.
--
-- ⚠️ NE JAMAIS exécuter ce fichier sur une base de production. Il crée un
-- utilisateur d'authentification et écrase les données de l'artisan de test.
--
-- Le mot de passe ci-dessous n'est PAS un secret : il n'ouvre qu'une base
-- jetable, locale, dont les clés d'API sont déjà les clés de démo publiques de
-- Supabase — identiques sur toutes les machines du monde. Il est en clair
-- exprès : `verify:ui` doit pouvoir ouvrir une VRAIE session dans un VRAI
-- Chrome, sinon les écrans authentifiés restent non mesurés, ce qu'ils sont
-- depuis le début du projet.
--
-- L'artisan de test est délibérément « installé » : SIRET, assurance
-- décennale, médiateur, taux horaire, catalogue rempli. Un profil incomplet
-- ferait rendre les écrans de mise en route au lieu des écrans à mesurer, et
-- bloquerait la génération des PDF.
-- ═══════════════════════════════════════════════════════════════════════════

\set artisan '11111111-1111-4111-8111-111111111111'
\set courriel 'verification@1minpro.test'

-- ── Utilisateur d'authentification ──────────────────────────────────────────
-- Le trigger `on_auth_user_created` crée la ligne `profiles` correspondante.
delete from auth.users where id = :'artisan';

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change, email_change_token_new
) values (
  '00000000-0000-0000-0000-000000000000', :'artisan', 'authenticated', 'authenticated',
  :'courriel', crypt('verification-locale-1minpro', gen_salt('bf')), now(),
  now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
  '', '', '', ''
);

insert into auth.identities (
  id, user_id, identity_data, provider, provider_id,
  last_sign_in_at, created_at, updated_at
) values (
  gen_random_uuid(), :'artisan',
  jsonb_build_object('sub', :'artisan', 'email', :'courriel'),
  'email', :'artisan', now(), now(), now()
);

-- ── Profil complet : un artisan installé, pas un compte neuf ────────────────
update public.profiles set
  metier              = 'plaquiste',
  raison_sociale      = 'Bax Plâtrerie',
  siret               = '90123456700018',
  ville               = 'Saint-Paul',
  code_postal         = '97460',
  adresse_complete    = '12 chemin des Filaos, 97460 Saint-Paul, La Réunion',
  telephone           = '0692000000',
  email_pro           = :'courriel',
  taux_horaire        = 45,
  marge_default       = 25,
  marge_materiaux_pct = 20,
  tva_default         = 10,
  acompte_pct         = 30,
  abonnement_status   = 'active',
  mediateur_nom       = 'Médiation de la consommation - CNPM',
  mediateur_url       = 'https://cnpm-mediation-consommation.eu',
  assurance_decennale = jsonb_build_object(
    'assureur', 'MAAF Pro', 'numero', 'DEC-2026-00417',
    'couverture', 'France entière et DOM'
  )
where id = :'artisan';

-- ── Clients ─────────────────────────────────────────────────────────────────
insert into public.clients (id, artisan_id, nom, email, telephone, adresse) values
  ('22222222-2222-4222-8222-222222222221', :'artisan', 'Marie Hoarau', 'marie.hoarau@example.test', '0692111111', '8 rue des Bougainvilliers, 97400 Saint-Denis'),
  ('22222222-2222-4222-8222-222222222222', :'artisan', 'SCI Les Alizés',  'contact@alizes.example.test', '0262222222', '45 avenue de la Plage, 97434 Saint-Gilles');

-- ── Devis : chaque statut représenté, pour que chaque badge soit rendu ──────
-- `contenu` respecte DevisContenuSchema (src/types/devis.ts) : les écrans le
-- parsent réellement, un JSON approximatif ferait rendre un état d'erreur.
insert into public.devis (
  id, artisan_id, client_id, numero, statut, contenu, total_ht, total_ttc,
  share_token, share_expires_at, envoye_le, accepte_le, refuse_le, created_at
)
select
  -- Identifiants DETERMINISTES : une suite de verification ne doit pas
  -- dependre d'un UUID tire au hasard. `verify:ui` mesure la fiche detaillee
  -- d'un devis precis, connu d'avance.
  ('33333333-3333-4333-8333-' || lpad(i::text, 12, '0'))::uuid,
  :'artisan',
  (case when i % 2 = 0 then '22222222-2222-4222-8222-222222222221'
                       else '22222222-2222-4222-8222-222222222222' end)::uuid,
  'DEV-2026-' || lpad(i::text, 3, '0'),
  (array['brouillon', 'envoye', 'accepte', 'refuse'])[1 + (i % 4)],
  jsonb_build_object(
    'titre', 'Cloisons et doublage — lot ' || i,
    'description_travaux', 'Fourniture et pose de cloisons BA13 sur ossature métallique, bandes et enduit, ponçage prêt à peindre.',
    'lignes', jsonb_build_array(
      jsonb_build_object('description', 'Cloison 72/48 BA13 simple peau', 'quantite', 18 + i,
        'unite', 'm²', 'prix_unitaire_ht', 42.5, 'tva', 10, 'total_ht', round((42.5 * (18 + i))::numeric, 2)),
      jsonb_build_object('description', 'Doublage thermique 13+80', 'quantite', 12,
        'unite', 'm²', 'prix_unitaire_ht', 56.0, 'tva', 10, 'total_ht', 672.0),
      jsonb_build_object('description', 'Bandes, enduit et ponçage', 'quantite', 8,
        'unite', 'h', 'prix_unitaire_ht', 45.0, 'tva', 10, 'total_ht', 360.0)
    ),
    'total_ht',  round((42.5 * (18 + i) + 672 + 360)::numeric, 2),
    'total_tva', round(((42.5 * (18 + i) + 672 + 360) * 0.10)::numeric, 2),
    'total_ttc', round(((42.5 * (18 + i) + 672 + 360) * 1.10)::numeric, 2),
    'conditions', 'Acompte de 30 % à la commande, solde à la réception des travaux.',
    'delai_realisation', '3 semaines à compter de l''acceptation',
    'validite_jours', 30
  ),
  round((42.5 * (18 + i) + 672 + 360)::numeric, 2),
  round(((42.5 * (18 + i) + 672 + 360) * 1.10)::numeric, 2),
  case when (i % 4) in (1, 2, 3) then 'jeton-de-verification-' || i else null end,
  case when (i % 4) in (1, 2, 3) then now() + interval '30 days' else null end,
  case when (i % 4) in (1, 2, 3) then now() - interval '6 days' else null end,
  case when (i % 4) = 2 then now() - interval '2 days' else null end,
  case when (i % 4) = 3 then now() - interval '1 day'  else null end,
  now() - (i || ' days')::interval
from generate_series(1, 12) as i;

-- ── Factures : les quatre types, les quatre statuts ─────────────────────────
insert into public.factures (
  artisan_id, client_id, devis_id, numero, type, statut,
  contenu, total_ht, total_tva, total_ttc, acompte_pct, net_a_payer_ttc,
  emise_le, created_at
)
select
  :'artisan',
  d.client_id,
  d.id,
  'FAC-2026-' || lpad(row_number() over (order by d.numero)::text, 3, '0'),
  (array['acompte', 'situation', 'solde', 'avoir'])[1 + (row_number() over (order by d.numero)::int % 4)],
  (array['emise', 'payee', 'brouillon', 'annulee'])[1 + (row_number() over (order by d.numero)::int % 4)],
  d.contenu,
  d.total_ht,
  round((d.total_ttc - d.total_ht)::numeric, 2),
  d.total_ttc,
  30,
  round((d.total_ttc * 0.30)::numeric, 2),
  now() - interval '3 days',
  now() - interval '3 days'
from public.devis d
where d.artisan_id = :'artisan' and d.statut = 'accepte';

-- ── Catalogue de prestations ────────────────────────────────────────────────
insert into public.prestations_catalogue
  (artisan_id, nom, categorie, description, unite, temps_minutes_par_unite, prix_mo_unitaire_ht)
values
  (:'artisan', 'Cloison 72/48 BA13 simple peau', 'Cloisons', 'Ossature métallique 48 mm, BA13 sur chaque face, bandes comprises', 'm²', 38, 28.50),
  (:'artisan', 'Cloison 98/48 BA13 double peau', 'Cloisons', 'Deux plaques par face, isolation acoustique 45 mm', 'm²', 55, 41.25),
  (:'artisan', 'Doublage thermique 13+80', 'Doublages', 'Polystyrène graphité 80 mm collé, BA13', 'm²', 32, 24.00),
  (:'artisan', 'Doublage sur ossature 13+100', 'Doublages', 'Ossature 48 mm, laine de verre 100 mm, BA13', 'm²', 42, 31.50),
  (:'artisan', 'Plafond suspendu BA13', 'Plafonds', 'Suspentes, fourrures, BA13 vissé, bandes', 'm²', 48, 36.00),
  (:'artisan', 'Trappe de visite 60×60', 'Plafonds', 'Fourniture et pose, cadre alu', 'u', 45, 33.75),
  (:'artisan', 'Bandes, enduit et ponçage', 'Finitions', 'Traitement des joints, deux passes, ponçage prêt à peindre', 'h', 60, 45.00),
  (:'artisan', 'Enduit de lissage', 'Finitions', 'Passe de lissage sur support existant', 'm²', 18, 13.50),
  (:'artisan', 'Habillage de gaine technique', 'Cloisons', 'Coffrage BA13 sur ossature, angles renforcés', 'ml', 40, 30.00),
  (:'artisan', 'Isolation combles soufflée', 'Isolation', 'Ouate de cellulose, R = 7', 'm²', 12, 9.00),
  (:'artisan', 'Dépose cloison existante', 'Démolition', 'Dépose, tri et évacuation en déchèterie', 'm²', 25, 18.75),
  (:'artisan', 'Renfort pour meuble suspendu', 'Cloisons', 'Rail et panneau OSB intégrés à l''ossature', 'u', 30, 22.50);

-- ── Matériaux ───────────────────────────────────────────────────────────────
insert into public.materiaux (artisan_id, nom, unite, prix_achat_ht, fournisseur)
values
  (:'artisan', 'Plaque BA13 250×120', 'u', 6.90, 'Point P'),
  (:'artisan', 'Rail 48 mm (3 m)', 'u', 4.20, 'Point P'),
  (:'artisan', 'Montant 48 mm (3 m)', 'u', 4.60, 'Point P'),
  (:'artisan', 'Laine de verre 100 mm', 'm²', 7.80, 'Gedimat'),
  (:'artisan', 'Enduit à joints 25 kg', 'u', 18.50, 'Gedimat'),
  (:'artisan', 'Bande à joint 150 m', 'u', 3.40, 'Point P');

-- ── Observations de prix (analytique du dashboard) ──────────────────────────
insert into public.prix_observations (
  artisan_id, devis_id, description, description_norm, unite, quantite, tva,
  prix_unitaire_ht, prix_ia_ht, edite, ecart_pct, source, created_at
)
select
  :'artisan',
  d.id,
  'Cloison 72/48 BA13 simple peau',
  'cloison 72 48 ba13 simple peau',
  'm2',
  18,
  10,
  42.5,
  case when (row_number() over ()) % 3 = 0 then 39.5 else 42.5 end,
  (row_number() over ()) % 3 = 0,
  case when (row_number() over ()) % 3 = 0 then 7.59 else 0 end,
  'generation',
  now() - (row_number() over () || ' days')::interval
from public.devis d where d.artisan_id = :'artisan';

-- ── Un lien de partage EXPIRÉ ───────────────────────────────────────────────
--
-- « Lien expiré » est un état que le client de l'artisan rencontre pour de
-- vrai : il rouvre un vieux courriel après la validité du devis. L'écran doit
-- le lui dire ET lui donner une suite (« contactez votre artisan »).
--
-- Sans jeton périmé dans le jeu d'essai, cet écran n'était mesurable par rien.
-- On périme le devis 9, qu'aucun autre contrôle n'utilise.
update public.devis
   set share_token = 'jeton-expire',
       share_expires_at = now() - interval '1 day'
 where artisan_id = :'artisan'
   and numero = 'DEV-2026-009';
