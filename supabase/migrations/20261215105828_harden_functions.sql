-- =========================================================
-- Migration : durcissement après le Security Advisor (#12)
-- =========================================================

-- 1. handle_new_user est une fonction de trigger :
--    personne n'a à l'appeler via l'API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 2. Les fonctions d'aide de la RLS passent dans un schéma
--    non exposé par l'API. Les règles RLS les retrouvent
--    toujours (elles les désignent par leur numéro interne).
create schema if not exists private;
grant usage on schema private to authenticated;

alter function public.is_member(uuid)          set schema private;
alter function public.is_admin(uuid)           set schema private;
alter function public.shares_family_with(uuid) set schema private;

-- 3. regenerate_invite_code appelait public.is_admin par son nom :
--    on la réécrit avec le nouveau chemin.
create or replace function public.regenerate_invite_code(p_family_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code     text;
  v_attempts int := 0;
begin
  if not private.is_admin(p_family_id) then
    raise exception 'Réservé aux gestionnaires' using errcode = '42501';
  end if;

  loop
    begin
      update public.families
      set invite_code = public.generate_invite_code()
      where id = p_family_id
      returning invite_code into v_code;
      exit;
    exception when unique_violation then
      v_attempts := v_attempts + 1;
      if v_attempts >= 5 then
        raise;
      end if;
    end;
  end loop;

  return v_code;
end;
$$;