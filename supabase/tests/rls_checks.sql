-- =========================================================
-- Tests de sécurité RLS (#11) : critère du jalon L1
-- « Un membre ne lit que les posts de sa famille »
--
-- À lancer EN ENTIER dans le SQL Editor de Supabase.
-- Chaque test se fait passer pour quelqu'un, tente une action,
-- note le résultat, puis ANNULE tout ce qu'il a fait.
--
-- Données de test nécessaires :
--   test-a@exemple.com  Alice  gestionnaire de « Famille Un »
--   test-b@exemple.com  Bruno  membre de « Famille Un »
--   test-c@exemple.com  Chloé  gestionnaire de « Famille Deux »
--   « Le post d'Alice » + 1 photo dans le dossier de « Famille Un »
--   Les numéros de gazette de test sont recréés à chaque lancement (section 0).
-- =========================================================


-- =========================================================
-- 0. Décor : un post de Bruno et une destinataire
--    (effacés puis recréés à chaque lancement)
-- =========================================================
delete from public.posts where caption = 'Post de Bruno (test)';

insert into public.posts (family_id, author_id, caption, photo_path)
select f.id, u.id, 'Post de Bruno (test)', f.id::text || '/bruno.jpg'
from public.families f, auth.users u
where f.name = 'Famille Un' and u.email = 'test-b@exemple.com';

delete from public.gazette_recipients where name = 'Mamie Test';

insert into public.gazette_recipients (family_id, name, delivery, postal_address)
select id, 'Mamie Test', 'postal', '1 rue du Test'
from public.families where name = 'Famille Un';

-- Gazettes (L4-05) : Famille Un a un numéro en cours ce mois-ci et un numéro
-- validé en novembre 2026 ; Famille Deux a déjà utilisé ses 5 compositions.
delete from public.gazettes
where family_id in (select id from public.families where name in ('Famille Un', 'Famille Deux'));

insert into public.gazettes (family_id, issue_month, statut, compositions)
select id, (date_trunc('month', now() at time zone 'Europe/Paris'))::date, 'a_relire', 0
from public.families where name = 'Famille Un'
union all
select id, date '2026-11-01', 'valide', 1
from public.families where name = 'Famille Un'
union all
select id, (date_trunc('month', now() at time zone 'Europe/Paris'))::date, 'a_relire', 5
from public.families where name = 'Famille Deux';


-- =========================================================
-- 1. L'outil : exécuter une requête « en tant que »
--    quelqu'un, noter le résultat, puis tout annuler.
--    Fonction temporaire : disparaît à la fin de l'exécution.
-- =========================================================
create or replace function pg_temp.run_as(p_who text, p_sql text)
returns text
language plpgsql
as $$
declare
  v_uid    uuid;
  v_result text;
begin
  begin
    -- Prendre l'identité demandée
    if p_who = 'anon' then
      perform set_config('request.jwt.claims', '{"role":"anon"}', true);
      set local role anon;
    else
      select id into v_uid from auth.users where email = p_who;
      if v_uid is null then
        return 'COMPTE INTROUVABLE';
      end if;
      perform set_config('request.jwt.claims',
        json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
      set local role authenticated;
    end if;

    -- Tenter l'action et noter le résultat
    execute p_sql into v_result;

    -- Erreur volontaire : annule l'action ET le changement d'identité
    raise exception using errcode = 'P0099', message = 'annulation volontaire';

  exception
    when sqlstate 'P0099' then
      null;                                 -- notre annulation : rien à signaler
    when others then
      v_result := 'ERREUR ' || sqlstate;    -- une vraie erreur : on note son code
  end;

  return coalesce(v_result, 'NULL');
end;
$$;


-- =========================================================
-- 2. Les tests
-- =========================================================
with ids as (
  select
    (select id::text from public.families where name = 'Famille Un')       as f1,
    (select id::text from public.families where name = 'Famille Deux')     as f2,
    (select id::text from auth.users where email = 'test-a@exemple.com')   as alice,
    to_char(now() at time zone 'Europe/Paris', 'YYYY-MM')                  as mois
),
tests as (
  select t.*
  from ids
  cross join lateral (values

    -- ---------- POSTS (le jalon) ----------
    (1,  'test-b@exemple.com', 'Bruno voit les 2 posts de sa famille', '2',
         format($q$select count(*) from public.posts where family_id = %L$q$, f1)),

    (2,  'test-c@exemple.com', 'Chloé ne voit AUCUN post de la Famille Un', '0',
         format($q$select count(*) from public.posts where family_id = %L$q$, f1)),

    (3,  'test-c@exemple.com', 'Chloé ne peut pas publier dans la Famille Un', 'ERREUR 42501',
         format($q$insert into public.posts (family_id, caption, photo_path)
                   values (%L, 'Intrusion', %L)$q$, f1, f1 || '/intrus.jpg')),

    (4,  'test-b@exemple.com', 'Bruno peut publier dans sa famille (contrôle)', '1',
         format($q$with x as (insert into public.posts (family_id, caption, photo_path)
                   values (%L, 'Coucou', %L) returning 1) select count(*) from x$q$, f1, f1 || '/coucou.jpg')),

    (5,  'test-b@exemple.com', 'Bruno peut modifier SA légende (contrôle)', '1',
         $q$with x as (update public.posts set caption = 'Modifié'
            where author_id = auth.uid() returning 1) select count(*) from x$q$),

    (6,  'test-b@exemple.com', 'Bruno ne peut pas modifier le post d''Alice', '0',
         $q$with x as (update public.posts set caption = 'Piraté'
            where author_id <> auth.uid() returning 1) select count(*) from x$q$),

    (7,  'test-b@exemple.com', 'Bruno ne peut pas supprimer le post d''Alice', '0',
         $q$with x as (delete from public.posts
            where author_id <> auth.uid() returning 1) select count(*) from x$q$),

    (8,  'test-a@exemple.com', 'Alice (gestionnaire) peut supprimer le post de Bruno', '1',
         $q$with x as (delete from public.posts
            where author_id <> auth.uid() returning 1) select count(*) from x$q$),

    (9,  'test-a@exemple.com', 'Personne ne peut changer le mois d''un post', 'ERREUR 42501',
         $q$update public.posts set issue_month = '2026-01-01'$q$),

    (10, 'anon', 'Un visiteur non connecté ne lit aucun post', 'ERREUR 42501',
         $q$select count(*) from public.posts$q$),

    -- ---------- FAMILLES ET MEMBRES ----------
    (11, 'test-c@exemple.com', 'Chloé ne voit que sa propre famille', 'Famille Deux',
         $q$select string_agg(name, ', ' order by name) from public.families$q$),

    (12, 'test-b@exemple.com', 'Bruno ne peut pas se nommer gestionnaire', 'ERREUR 42501',
         $q$with x as (update public.family_members set role = 'admin'
            where user_id = auth.uid() returning 1) select count(*) from x$q$),

    (13, 'test-b@exemple.com', 'Bruno ne peut pas créer une famille en direct', 'ERREUR 42501',
         $q$insert into public.families (name) values ('Pirate')$q$),

    (14, 'test-b@exemple.com', 'Bruno ne peut pas s''ajouter à la Famille Deux', 'ERREUR 42501',
         format($q$insert into public.family_members (family_id, user_id)
                   values (%L, auth.uid())$q$, f2)),

    (15, 'test-b@exemple.com', 'Un faux code d''invitation est refusé', 'NULL',
         $q$select public.join_family('ZZZZZZ')$q$),

    (16, 'test-b@exemple.com', 'Bruno (membre) ne peut pas régénérer le code', 'ERREUR 42501',
         format($q$select public.regenerate_invite_code(%L)$q$, f1)),

    (17, 'test-a@exemple.com', 'Alice (gestionnaire) peut régénérer le code (contrôle)', '6',
         format($q$select length(public.regenerate_invite_code(%L))$q$, f1)),

    -- ---------- PROFILS ----------
    (18, 'test-c@exemple.com', 'Chloé ne voit que son propre profil', '1',
         $q$select count(*) from public.profiles$q$),

    (19, 'test-b@exemple.com', 'Bruno voit son profil et celui d''Alice', '2',
         $q$select count(*) from public.profiles$q$),

    (20, 'test-b@exemple.com', 'Bruno ne peut pas modifier le prénom d''Alice', '0',
         format($q$with x as (update public.profiles set first_name = 'Piraté'
                   where id = %L returning 1) select count(*) from x$q$, alice)),

    -- ---------- DESTINATAIRES (données personnelles) ----------
    (21, 'test-b@exemple.com', 'Bruno (membre) ne voit pas les adresses', '0',
         $q$select count(*) from public.gazette_recipients$q$),

    (22, 'test-a@exemple.com', 'Alice (gestionnaire) voit les destinataires', '1',
         $q$select count(*) from public.gazette_recipients$q$),

    -- ---------- PHOTOS ----------
    (23, 'test-b@exemple.com', 'Bruno voit la photo de sa famille', '1',
         $q$select count(*) from storage.objects
            where bucket_id = 'photos' and name not like '%.emptyFolderPlaceholder'
              and name not like '%-mini.jpg'$q$),   -- la miniature du mur ne compte pas

    (24, 'test-c@exemple.com', 'Chloé ne voit pas les photos de la Famille Un', '0',
         $q$select count(*) from storage.objects
            where bucket_id = 'photos' and name not like '%.emptyFolderPlaceholder'$q$),

    (25, 'test-c@exemple.com', 'Chloé ne peut pas déposer de photo chez la Famille Un', 'ERREUR 42501',
         format($q$insert into storage.objects (bucket_id, name, owner_id)
                   values ('photos', %L, auth.uid()::text)$q$, f1 || '/intrus.jpg')),

    -- ---------- VISITEUR NON CONNECTÉ ----------
    (26, 'anon', 'Un visiteur ne voit aucune famille', 'ERREUR 42501',
         $q$select count(*) from public.families$q$),

    (27, 'anon', 'Un visiteur peut appeler ping (anti-pause)', 'pong',
         $q$select public.ping()$q$),

    -- ---------- POSTS : ajouts du L3 (#53) ----------
    (28, 'test-b@exemple.com', 'Bruno ne peut pas changer la photo de son post', 'ERREUR 42501',
         $q$update public.posts set photo_path = photo_path where author_id = auth.uid()$q$),

    (29, 'test-b@exemple.com', 'Bruno ne peut pas déplacer son post dans une autre famille', 'ERREUR 42501',
         format($q$update public.posts set family_id = %L where author_id = auth.uid()$q$, f2)),

    (30, 'test-b@exemple.com', 'Bruno ne peut pas publier au nom d''Alice', 'ERREUR 42501',
         format($q$insert into public.posts (family_id, author_id, caption, photo_path)
                   values (%L, %L, 'Usurpation', %L)$q$, f1, alice, f1 || '/usurpation.jpg')),

    (31, 'test-b@exemple.com', 'Une photo hors du dossier de la famille est refusée', 'ERREUR 23514',
         format($q$insert into public.posts (family_id, caption, photo_path)
                   values (%L, 'Mauvais dossier', %L)$q$, f1, f2 || '/ailleurs.jpg')),

    -- ---------- GAZETTES : ajouts du L4 (L4-05) ----------
    (32, 'test-b@exemple.com', 'Bruno (membre) ne voit que le numéro validé', '1',
         $q$select count(*) from public.gazettes$q$),

    (33, 'test-a@exemple.com', 'Alice (gestionnaire) voit aussi le numéro en cours', '2',
         $q$select count(*) from public.gazettes$q$),

    (34, 'test-c@exemple.com', 'Chloé ne voit aucun numéro de la Famille Un', '0',
         format($q$select count(*) from public.gazettes where family_id = %L$q$, f1)),

    (35, 'test-b@exemple.com', 'Bruno (membre) ne peut pas lancer une composition', 'ERREUR 42501',
         format($q$select public.reserver_composition(%L, (date_trunc('month', now() at time zone 'Europe/Paris'))::date)$q$, f1)),

    (36, 'test-a@exemple.com', 'Alice lance une composition : il en reste 4', '4',
         format($q$select public.reserver_composition(%L, (date_trunc('month', now() at time zone 'Europe/Paris'))::date)$q$, f1)),

    (37, 'test-c@exemple.com', 'La 6e composition du mois est refusée', 'ERREUR PN012',
         format($q$select public.reserver_composition(%L, (date_trunc('month', now() at time zone 'Europe/Paris'))::date)$q$, f2)),

    (38, 'test-a@exemple.com', 'Alice ne peut pas remettre le compteur à zéro', 'ERREUR 42501',
         $q$update public.gazettes set compositions = 0$q$),

    (39, 'test-b@exemple.com', 'Bruno ne peut pas créer un numéro directement', 'ERREUR 42501',
         format($q$insert into public.gazettes (family_id, issue_month) values (%L, '2026-10-01')$q$, f1)),

    (40, 'test-b@exemple.com', 'Bruno ne peut pas modifier un numéro', '0',
         $q$with x as (update public.gazettes set erreur = 'piraté' returning 1) select count(*) from x$q$),

    (41, 'test-a@exemple.com', 'Un numéro validé ne change plus', 'ERREUR PN013',
         $q$update public.gazettes set erreur = 'retouche' where statut = 'valide'$q$),

    (42, 'test-a@exemple.com', 'Un numéro validé ne repasse pas en cours', 'ERREUR PN013',
         $q$update public.gazettes set statut = 'en_cours' where statut = 'valide'$q$),

    (43, 'test-b@exemple.com', 'Bruno lit les fichiers du numéro validé', 'true',
         format($q$select public.gazette_fichier_lisible(%L)$q$, f1 || '/2026-11/numero.pdf')),

    (44, 'test-b@exemple.com', 'Bruno ne lit pas les fichiers du numéro en cours', 'false',
         format($q$select public.gazette_fichier_lisible(%L)$q$, f1 || '/' || mois || '/page-1.jpg')),

    (45, 'test-c@exemple.com', 'Chloé ne lit pas les fichiers de la Famille Un', 'false',
         format($q$select public.gazette_fichier_lisible(%L)$q$, f1 || '/2026-11/numero.pdf')),

    (46, 'test-a@exemple.com', 'Alice dépose une page du numéro en cours (contrôle)', '1',
         format($q$with x as (insert into storage.objects (bucket_id, name, owner_id)
                   values ('gazettes', %L, auth.uid()::text) returning 1) select count(*) from x$q$,
                f1 || '/' || mois || '/page-1.jpg')),

    (47, 'test-a@exemple.com', 'Personne ne dépose de fichier dans un numéro validé', 'ERREUR 42501',
         format($q$insert into storage.objects (bucket_id, name, owner_id)
                   values ('gazettes', %L, auth.uid()::text)$q$, f1 || '/2026-11/retouche.pdf')),

    (48, 'test-c@exemple.com', 'Chloé ne dépose rien dans la Famille Un', 'ERREUR 42501',
         format($q$insert into storage.objects (bucket_id, name, owner_id)
                   values ('gazettes', %L, auth.uid()::text)$q$, f1 || '/' || mois || '/intrus.pdf'))

  ) as t(n, qui, test, attendu, requete)
)
select
  n                                                     as "#",
  test,
  attendu,
  obtenu,
  case when obtenu = attendu then '✅' else '❌' end   as resultat
from (
  select *, pg_temp.run_as(qui, requete) as obtenu
  from tests
) r
order by n;