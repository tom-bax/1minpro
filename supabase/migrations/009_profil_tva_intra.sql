-- 009 — numéro de TVA intracommunautaire de l'artisan.
--
-- POURQUOI CETTE COLONNE MANQUAIT ET CE QUE ÇA CASSAIT.
--
-- `/api/factures/[id]/pdf` demandait `tva_intra` dans son `select`. La colonne
-- n'a jamais existé : PostgREST renvoyait donc une erreur, et la route rendait
-- « Tes informations n'ont pas pu être chargées ». Autrement dit **aucune
-- facture ne pouvait être imprimée en PDF**, jamais, depuis l'origine.
--
-- Le défaut n'a été vu qu'en générant une facture pour de vrai (2026-09-05).
-- Il était d'autant plus discret que la route échoue POLIMENT : le garde-fou
-- « profil illisible » ajouté en #108 transformait le plantage en message
-- rassurant, ce qui rendait la panne plus difficile à distinguer d'un incident
-- passager.
--
-- La mention est obligatoire sur une facture pour un assujetti à la TVA
-- (art. 242 nonies A du CGI) : la bonne réponse est d'ajouter la colonne, pas
-- de retirer le champ de la requête.

alter table public.profiles
  add column if not exists tva_intra text;

comment on column public.profiles.tva_intra is
  'Numéro de TVA intracommunautaire (ex. FR12345678901). Mention obligatoire sur les factures d''un assujetti — art. 242 nonies A du CGI. Facultatif pour un artisan en franchise en base.';
