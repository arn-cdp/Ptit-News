-- =========================================================
-- Tests de la gestion des membres (L2 #15)
--
-- À lancer EN ENTIER dans le SQL Editor, après seed_test_data.sql.
--   Alice  gestionnaire de « Famille Un »
--   Bruno  membre de « Famille Un »
--   Chloé  gestionnaire (seule) de « Famille Deux »
-- Tout est annulé après chaque test.
-- =========================================================

-- run_as(qui, préparation, action, vérification)
--   préparation  : exécutée en administrateur, avant (ou null)
--   action       : exécutée au nom de « qui »
--   vérification : exécutée en administrateur, après (ou null :
--                  on garde alors le résultat de l'action)
create or replace function pg_temp.run_as(p_who text, p_prep text, p_sql text, p_verif text)
returns text
language plpgsql
as $$
declare
  v_uid    uuid;
  v_result text;
begin
  select id into v_uid from auth.users where email = p_who;
  if v_uid is null then
    return 'COMPTE INTROUVABLE';
  end if;

  begin
    if p_prep is not null then
      execute p_prep;
    end if;

    perform set_config('request.jwt.claims',
      json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    set local role authenticated;

    if p_verif is null then
      execute p_sql into v_result;
    else
      execute p_sql;
      reset role;                       -- retour aux droits d'administrateur
      execute p_verif into v_result;    -- vérification sans filtre RLS
    end if;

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
    (select id::text from public.families where name = 'Famille Un')       as f1,
    (select id::text from public.families where name = 'Famille Deux')     as f2,
    (select id::text from auth.users where email = 'test-a@exemple.com')   as alice,
    (select id::text from auth.users where email = 'test-b@exemple.com')   as bruno,
    (select id::text from auth.users where email = 'test-c@exemple.com')   as chloe
),
tests as (
  select t.*
  from ids
  cross join lateral (values

    -- ---------- RÔLES ----------
    (1, 'test-b@exemple.com', 'Bruno (membre) ne peut pas nommer un gestionnaire', 'ERREUR 42501',
        null,
        format($q$select public.set_member_role(%L, %L, 'admin')$q$, f1, bruno),
        null),

    (2, 'test-a@exemple.com', 'Alice nomme Bruno gestionnaire : 2 gestionnaires', '2',
        null,
        format($q$select public.set_member_role(%L, %L, 'admin')$q$, f1, bruno),
        format($q$select count(*)::text from public.family_members where family_id = %L and role = 'admin'$q$, f1)),

    (3, 'test-a@exemple.com', 'Pas de 3e gestionnaire', 'ERREUR PN006',
        format($q$insert into public.family_members (family_id, user_id, role) values (%L, %L, 'admin')$q$, f1, chloe),
        format($q$select public.set_member_role(%L, %L, 'admin')$q$, f1, bruno),
        null),

    (4, 'test-a@exemple.com', 'La seule gestionnaire ne peut pas se rétrograder', 'ERREUR PN007',
        null,
        format($q$select public.set_member_role(%L, %L, 'member')$q$, f1, alice),
        null),

    (5, 'test-a@exemple.com', 'Avec 2 gestionnaires, Alice peut se rétrograder', 'member',
        format($q$update public.family_members set role = 'admin' where family_id = %L and user_id = %L$q$, f1, bruno),
        format($q$select public.set_member_role(%L, %L, 'member')$q$, f1, alice),
        format($q$select role from public.family_members where family_id = %L and user_id = %L$q$, f1, alice)),

    -- ---------- RETIRER UN MEMBRE ----------
    (6, 'test-b@exemple.com', 'Bruno (membre) ne peut retirer personne', 'ERREUR 42501',
        null,
        format($q$select public.remove_member(%L, %L)$q$, f1, alice),
        null),

    (7, 'test-a@exemple.com', 'Alice retire Bruno', '0',
        null,
        format($q$select public.remove_member(%L, %L)$q$, f1, bruno),
        format($q$select count(*)::text from public.family_members where family_id = %L and user_id = %L$q$, f1, bruno)),

    (8, 'test-a@exemple.com', 'Alice ne peut pas se retirer elle-même', 'ERREUR PN010',
        null,
        format($q$select public.remove_member(%L, %L)$q$, f1, alice),
        null),

    (9, 'test-a@exemple.com', 'On ne retire pas directement un gestionnaire', 'ERREUR PN008',
        format($q$update public.family_members set role = 'admin' where family_id = %L and user_id = %L$q$, f1, bruno),
        format($q$select public.remove_member(%L, %L)$q$, f1, bruno),
        null),

    (10, 'test-a@exemple.com', 'Retirer quelqu''un qui n''est pas membre', 'ERREUR PN009',
        null,
        format($q$select public.remove_member(%L, %L)$q$, f1, chloe),
        null),

    (11, 'test-c@exemple.com', 'Chloé ne peut rien faire dans la Famille Un', 'ERREUR 42501',
        null,
        format($q$select public.remove_member(%L, %L)$q$, f1, bruno),
        null),

    -- ---------- QUITTER ----------
    (12, 'test-b@exemple.com', 'Bruno quitte la Famille Un', '0',
        null,
        format($q$select public.leave_family(%L)$q$, f1),
        format($q$select count(*)::text from public.family_members where family_id = %L and user_id = %L$q$, f1, bruno)),

    (13, 'test-a@exemple.com', 'La seule gestionnaire ne peut pas quitter', 'ERREUR PN007',
        null,
        format($q$select public.leave_family(%L)$q$, f1),
        null),

    (14, 'test-a@exemple.com', 'Alice peut quitter si Bruno est gestionnaire', '1',
        format($q$update public.family_members set role = 'admin' where family_id = %L and user_id = %L$q$, f1, bruno),
        format($q$select public.leave_family(%L)$q$, f1),
        format($q$select count(*)::text from public.family_members where family_id = %L$q$, f1)),

    (15, 'test-c@exemple.com', 'Chloé, seule membre, ne peut pas quitter', 'ERREUR PN011',
        null,
        format($q$select public.leave_family(%L)$q$, f2),
        null),

    (16, 'test-c@exemple.com', 'Quitter une famille dont on n''est pas membre', 'ERREUR PN009',
        null,
        format($q$select public.leave_family(%L)$q$, f1),
        null),

    -- ---------- ACCÈS DIRECT FERMÉ ----------
    (17, 'test-a@exemple.com', 'Une gestionnaire ne peut pas changer un rôle en direct', 'ERREUR 42501',
        null,
        format($q$update public.family_members set role = 'admin' where family_id = %L and user_id = %L$q$, f1, bruno),
        null),

    (18, 'test-b@exemple.com', 'Un membre ne peut pas quitter en direct', 'ERREUR 42501',
        null,
        $q$delete from public.family_members where user_id = auth.uid()$q$,
        null),

    (19, 'test-a@exemple.com', 'Une gestionnaire ne peut pas retirer en direct', 'ERREUR 42501',
        null,
        format($q$delete from public.family_members where family_id = %L and user_id = %L$q$, f1, bruno),
        null)

  ) as t(n, qui, test, attendu, preparation, action, verification)
)
select
  n                                                     as "#",
  test,
  attendu,
  obtenu,
  case when obtenu = attendu then '✅' else '❌' end   as resultat
from (
  select *, pg_temp.run_as(qui, preparation, action, verification) as obtenu
  from tests
) r
order by n;