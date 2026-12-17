-- =========================================================
-- Tests des limites de familles (L2 #9)
--
-- À lancer EN ENTIER dans le SQL Editor de Supabase,
-- après seed_test_data.sql.
--
-- Données de test (seed_test_data.sql) :
--   Alice  gestionnaire de « Famille Un »
--   Bruno  membre de « Famille Un »
--   Chloé  gestionnaire de « Famille Deux »
-- Chaque test est annulé : les données ne bougent pas.
-- =========================================================

-- L'outil « en tant que » (même principe que rls_checks.sql)
create or replace function pg_temp.run_as(p_who text, p_sql text)
returns text
language plpgsql
as $$
declare
  v_uid    uuid;
  v_result text;
begin
  begin
    select id into v_uid from auth.users where email = p_who;
    if v_uid is null then
      return 'COMPTE INTROUVABLE';
    end if;
    perform set_config('request.jwt.claims',
      json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    set local role authenticated;

    execute p_sql into v_result;

    raise exception using errcode = 'P0099', message = 'annulation volontaire';
  exception
    when sqlstate 'P0099' then
      null;
    when others then
      v_result := 'ERREUR ' || sqlstate;
  end;
  return coalesce(v_result, 'NULL');
end;
$$;

with ids as (
  select
    (select id::text      from public.families where name = 'Famille Un')   as f1,
    (select id::text      from public.families where name = 'Famille Deux') as f2,
    (select invite_code   from public.families where name = 'Famille Un')   as code1,
    (select invite_code   from public.families where name = 'Famille Deux') as code2
),
tests as (
  select t.*
  from ids
  cross join lateral (values

    -- ---------- CRÉER UNE FAMILLE ----------
    (1, 'test-c@exemple.com', 'Chloé (1 famille) peut créer une famille', 'true',
        $q$select (public.create_family('Famille de Chloé') is not null)::text$q$),

    (2, 'test-c@exemple.com', 'Chloé ne peut pas en créer une deuxième', 'ERREUR PN002',
        $q$select public.create_family('Une')::text || public.create_family('Deux')::text$q$),

    (3, 'test-c@exemple.com', 'Un nom vide est refusé', 'ERREUR PN005',
        $q$select public.create_family('   ')::text$q$),

    (4, 'test-c@exemple.com', 'Un nom de plus de 60 caractères est refusé', 'ERREUR PN005',
        $q$select public.create_family(repeat('a', 61))::text$q$),

    -- ---------- REJOINDRE UNE FAMILLE ----------
    (5, 'test-b@exemple.com', 'Bruno (1 famille) peut rejoindre la Famille Deux', 'true',
        format($q$select (public.join_family(%L) = %L::uuid)::text$q$, code2, f2)),

    (6, 'test-b@exemple.com', 'Bruno ne peut pas rejoindre sa propre famille', 'ERREUR PN004',
        format($q$select public.join_family(%L)::text$q$, code1)),

    (7, 'test-b@exemple.com', 'Le code fonctionne aussi en minuscules avec tiret', 'true',
        format($q$select (public.join_family(%L) = %L::uuid)::text$q$,
               lower(left(code2, 3) || '-' || substr(code2, 4)), f2)),

    -- ---------- 2 FAMILLES MAXIMUM ----------
    (8, 'test-b@exemple.com', 'Bruno (2 familles) ne peut pas en créer une 3e', 'ERREUR PN001',
        format($q$select public.join_family(%L)::text || public.create_family('Trois')::text$q$, code2)),

    (9, 'test-c@exemple.com', 'Chloé (2 familles) ne peut pas en rejoindre une 3e', 'ERREUR PN001',
        format($q$select public.create_family('Famille de Chloé')::text || public.join_family(%L)::text$q$, code1)),

    (10, 'test-b@exemple.com', 'À 2 familles, réutiliser un de ses codes dit « déjà membre »', 'ERREUR PN004',
        format($q$select public.join_family(%L)::text || public.join_family(%L)::text$q$, code2, code1)),

    (11, 'test-b@exemple.com', 'Aucune famille fantôme après un refus', '0',
        format($q$select count(*)::text from public.families where name = 'Fantôme'
                  and (select public.join_family(%L)) is not null$q$, code2)),

    -- ---------- ANTI-FORCE BRUTE ----------
    (12, 'test-b@exemple.com', 'Le 6e code faux en 15 min est bloqué', 'ERREUR PN003',
        $q$select count(public.join_family('ZZZZZZ'))::text from generate_series(1, 6)$q$)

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