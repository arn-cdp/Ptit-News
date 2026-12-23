-- =========================================================
-- P'tit News : l'environnement de test
--
-- À lancer dans le SQL Editor de Supabase, sur une base remise à zéro
-- (supabase/scripts/remise-a-zero.sql), APRÈS la migration acces_administrateur.
--
-- Il crée :
--   - ton compte administrateur, avec son identifiant habituel (GAZETTE_IA_COMPOSITEURS
--     reste valable), inscrit comme administrateur de la gazette ;
--   - les comptes de test des tests de sécurité : Alice, Bruno, Chloé (test-a/b/c@exemple.com),
--     dans « Famille Un » et « Famille Deux », avec le post d'Alice ;
--   - « Famille Martin (test) », créée le 1er octobre 2026, avec Léa (gestionnaire), Marc,
--     Camille et Hugo, et les 20 posts fictifs d'octobre et de novembre
--     (docs/ref_gazette/mois-fictifs) : de quoi composer les numéros d'octobre et de novembre.
--
-- Les photos ne passent pas par SQL : ensuite, lance une fois
--   node --env-file=.env.local supabase/scripts/photos-de-test.mjs
--
-- AVANT DE LANCER : remplace les 4 valeurs de la partie « RÉGLAGES » ci-dessous.
-- Ne commite pas ce fichier avec tes vraies valeurs.
-- =========================================================

do $$
declare
  -- ===== RÉGLAGES (à remplacer) =====
  v_admin_email   text := 'ton-adresse@exemple.com';
  v_admin_prenom  text := 'Arnaud';
  v_admin_mdp     text := 'MOT-DE-PASSE-ADMIN';      -- au moins 8 caractères
  v_test_mdp      text := 'MOT-DE-PASSE-DES-TESTS';  -- le même pour tous les comptes de test
  -- ==================================
  v_admin_id constant uuid := '54623f66-eb86-48b5-b4fe-7b7e65a465b4';
  v_un uuid;
  v_deux uuid;
  v_martin uuid;
  v_compte record;
  v_id uuid;
begin
  if v_admin_mdp like 'MOT-DE-PASSE%' or v_test_mdp like 'MOT-DE-PASSE%' or v_admin_email like '%@exemple.com' then
    raise exception 'Remplace d’abord les valeurs de la partie RÉGLAGES en haut du script.';
  end if;
  if length(v_admin_mdp) < 8 or length(v_test_mdp) < 8 then
    raise exception 'Les mots de passe doivent faire au moins 8 caractères.';
  end if;
  if exists (select 1 from public.families) then
    raise exception 'La base n’est pas vide : lance d’abord remise-a-zero.sql.';
  end if;

  -- 1. Les comptes, déjà confirmés (le profil et le prénom sont créés par le trigger habituel)
  for v_compte in
    select * from (values
      (v_admin_id,        v_admin_email,                v_admin_mdp, v_admin_prenom),
      (gen_random_uuid(), 'test-a@exemple.com',          v_test_mdp,  'Alice'),
      (gen_random_uuid(), 'test-b@exemple.com',          v_test_mdp,  'Bruno'),
      (gen_random_uuid(), 'test-c@exemple.com',          v_test_mdp,  'Chloé'),
      (gen_random_uuid(), 'test-lea@exemple.com',        v_test_mdp,  'Léa'),
      (gen_random_uuid(), 'test-marc@exemple.com',       v_test_mdp,  'Marc'),
      (gen_random_uuid(), 'test-camille@exemple.com',    v_test_mdp,  'Camille'),
      (gen_random_uuid(), 'test-hugo@exemple.com',       v_test_mdp,  'Hugo')
    ) as c(id, email, mdp, prenom)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      email_change_token_current, phone_change, phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_compte.id, 'authenticated', 'authenticated',
      lower(v_compte.email), extensions.crypt(v_compte.mdp, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('first_name', v_compte.prenom), now(), now(),
      '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_compte.id::text, v_compte.id,
      jsonb_build_object('sub', v_compte.id::text, 'email', lower(v_compte.email), 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;

  -- 2. Ton compte compose la gazette de toutes les familles
  insert into private.administrateurs (user_id) values (v_admin_id);

  -- 3. Les familles des tests de sécurité
  insert into public.families (name) values ('Famille Un') returning id into v_un;
  insert into public.families (name) values ('Famille Deux') returning id into v_deux;
  insert into public.family_members (family_id, user_id, role)
  select f, u.id, r
  from (values
    (v_un,   'test-a@exemple.com', 'admin'),
    (v_un,   'test-b@exemple.com', 'member'),
    (v_deux, 'test-c@exemple.com', 'admin')
  ) as v(f, email, r)
  join auth.users u on u.email = v.email;
  insert into public.posts (family_id, author_id, caption, photo_path)
  select v_un, id, 'Le post d''Alice', v_un::text || '/alice.jpg'
  from auth.users where email = 'test-a@exemple.com';

  -- 4. La famille de la gazette, née le 1er octobre 2026 (numéro 1 = octobre)
  insert into public.families (name, created_at)
  values ('Famille Martin (test)', '2026-10-01 10:00:00+02') returning id into v_martin;
  insert into public.family_members (family_id, user_id, role, joined_at)
  select v_martin, u.id, case when u.email = 'test-lea@exemple.com' then 'admin' else 'member' end, '2026-10-01 10:00:00+02'
  from auth.users u
  where u.email in ('test-lea@exemple.com', 'test-marc@exemple.com', 'test-camille@exemple.com', 'test-hugo@exemple.com');

  -- 5. Les 20 posts fictifs, à leur vraie date (le mois de la gazette suit, à l'heure de Paris)
  insert into public.posts (family_id, author_id, caption, photo_path, created_at, issue_month)
  select v_martin, pr.id, v.legende, v_martin::text || '/' || v.fichier, v.date::timestamptz,
         (date_trunc('month', v.date::timestamptz at time zone 'Europe/Paris'))::date
  from (values
    ('Léa', '2026-10-02T17:00:00Z', 'Mon nouveau vélo !!!', 'test-octobre-01.jpg'),
    ('Marc', '2026-10-04T12:40:00Z', 'Soupe de potiron maison, la première de l’automne.', 'test-octobre-02.jpg'),
    ('Camille', '2026-10-07T19:10:00Z', 'Moustache a trouvé la meilleure place du canapé.', 'test-octobre-03.jpg'),
    ('Hugo', '2026-10-10T15:30:00Z', 'On a gagné 3 à 1 ! J’ai marqué le deuxième.', 'test-octobre-04.jpg'),
    ('Léa', '2026-10-13T16:20:00Z', 'Dessin fait à l’école : notre maison avec tout le monde.', 'test-octobre-05.jpg'),
    ('Marc', '2026-10-17T10:00:00Z', 'Les dernières tomates du jardin.', 'test-octobre-06.jpg'),
    ('Camille', '2026-10-21T14:45:00Z', 'Le squelette de dinosaure du muséum, impressionnant.', 'test-octobre-07.jpg'),
    ('Hugo', '2026-10-24T08:20:00Z', 'Le parapluie n’a pas survécu au vent.', 'test-octobre-08.jpg'),
    ('Léa', '2026-10-27T17:50:00Z', 'Tas de feuilles = meilleur jeu du monde.', 'test-octobre-09.jpg'),
    ('Marc', '2026-10-31T20:00:00Z', 'Citrouilles sculptées pour ce soir.', 'test-octobre-10.jpg'),
    ('Camille', '2026-11-01T09:40:00Z', 'Départ à l’aube, direction la mer !', 'test-novembre-01.jpg'),
    ('Hugo', '2026-11-01T15:10:00Z', 'Papi nous attendait avec son vieux ciré jaune.', 'test-novembre-02.jpg'),
    ('Léa', '2026-11-02T11:20:00Z', 'Première balade sur la plage, il fait frais mais quel ciel.', 'test-novembre-03.jpg'),
    ('Camille', '2026-11-02T16:45:00Z', 'Le cerf-volant a tenu 3 minutes. Record battu.', 'test-novembre-04.jpg'),
    ('Marc', '2026-11-03T18:30:00Z', 'Les crêpes de Mamie, on ne s’en lasse pas.', 'test-novembre-05.jpg'),
    ('Hugo', '2026-11-04T10:05:00Z', 'Ma collection de coquillages (il en manque un, Léa l’a mangé... non je rigole).', 'test-novembre-06.jpg'),
    ('Léa', '2026-11-05T14:00:00Z', 'Il a plu toute la journée, alors puzzle géant.', 'test-novembre-07.jpg'),
    ('Marc', '2026-11-06T17:20:00Z', 'Le phare au coucher du soleil.', 'test-novembre-08.jpg'),
    ('Camille', '2026-11-07T12:30:00Z', 'Pique-nique dans les rochers avec Papi.', 'test-novembre-09.jpg'),
    ('Hugo', '2026-11-08T08:15:00Z', 'Dernier matin. On reviendra pour les grandes vacances.', 'test-novembre-10.jpg')
  ) as v(prenom, date, legende, fichier)
  join public.family_members m on m.family_id = v_martin
  join public.profiles pr on pr.id = m.user_id and pr.first_name = v.prenom;
end;
$$;

-- Bilan
select f.name as famille,
       string_agg(distinct p.first_name || ' (' || m.role || ')', ', ') as membres,
       (select count(*) from public.posts po where po.family_id = f.id) as posts
from public.families f
join public.family_members m on m.family_id = f.id
join public.profiles p on p.id = m.user_id
group by f.id, f.name
order by f.name;
