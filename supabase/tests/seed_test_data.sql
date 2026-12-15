-- =========================================================
-- Préparation des données de test (#11)
-- À lancer dans le SQL Editor AVANT rls_checks.sql.
-- Peut être relancé sans risque : il ne crée que ce qui manque.
--
-- Prérequis : les 3 comptes créés dans Authentication → Users
--   test-a@exemple.com, test-b@exemple.com, test-c@exemple.com
-- =========================================================

-- 1. Vérifier que les comptes existent
do $$
begin
  if (select count(*) from auth.users
      where email in ('test-a@exemple.com', 'test-b@exemple.com', 'test-c@exemple.com')) < 3 then
    raise exception 'Il manque des comptes de test : crée-les dans Authentication → Users';
  end if;
end;
$$;

-- 2. Les prénoms
update public.profiles p
set first_name = v.prenom
from (values
  ('test-a@exemple.com', 'Alice'),
  ('test-b@exemple.com', 'Bruno'),
  ('test-c@exemple.com', 'Chloé')
) as v(email, prenom)
join auth.users u on u.email = v.email
where p.id = u.id;

-- 3. Les deux familles, seulement si elles n'existent pas déjà
--    (on garde les anciennes, pour que le dossier de la photo reste valable)
insert into public.families (name)
select v.name
from (values ('Famille Un'), ('Famille Deux')) as v(name)
where not exists (select 1 from public.families f where f.name = v.name);

-- 4. Qui est dans quelle famille, avec quel rôle
insert into public.family_members (family_id, user_id, role)
select f.id, u.id, v.role
from (values
  ('Famille Un',   'test-a@exemple.com', 'admin'),
  ('Famille Un',   'test-b@exemple.com', 'member'),
  ('Famille Deux', 'test-c@exemple.com', 'admin')
) as v(famille, email, role)
join public.families f on f.name  = v.famille
join auth.users     u on u.email = v.email
on conflict (family_id, user_id) do update set role = excluded.role;

-- 5. Le post d'Alice, s'il n'existe pas
insert into public.posts (family_id, author_id, caption, photo_path)
select f.id, u.id, 'Le post d''Alice', f.id::text || '/alice.jpg'
from public.families f, auth.users u
where f.name = 'Famille Un'
  and u.email = 'test-a@exemple.com'
  and not exists (select 1 from public.posts where caption = 'Le post d''Alice');

-- 6. Bilan : ce qu'il y a maintenant
select
  f.name                                                        as famille,
  f.id                                                          as id_famille,
  string_agg(p.first_name || ' (' || m.role || ')', ', ')       as membres,
  (select count(*) from public.posts po where po.family_id = f.id) as posts,
  (select count(*) from storage.objects o
    where o.bucket_id = 'photos'
      and o.name like f.id::text || '/%'
      and o.name not like '%.emptyFolderPlaceholder')           as photos
from public.families f
left join public.family_members m on m.family_id = f.id
left join public.profiles       p on p.id = m.user_id
where f.name in ('Famille Un', 'Famille Deux')
group by f.id, f.name
order by f.name;