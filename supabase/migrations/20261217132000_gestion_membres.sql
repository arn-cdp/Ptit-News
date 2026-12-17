-- =========================================================
-- L2 #15 : gestion des membres
--   set_member_role : nommer ou retirer un gestionnaire
--   remove_member   : retirer un membre
--   leave_family    : quitter la famille
-- Invariant : chaque famille a entre 1 et 2 gestionnaires.
-- Codes d'erreur :
--   42501 réservé aux gestionnaires    PN006 déjà 2 gestionnaires
--   PN007 il faut 1 gestionnaire min.  PN008 retirer d'abord le rôle
--   PN009 pas membre de la famille     PN010 utiliser « Quitter »
--   PN011 dernier membre
-- =========================================================


-- ---------------------------------------------------------
-- 0. Aide : s'arrêter si la personne n'est pas gestionnaire
-- ---------------------------------------------------------
create function private.exiger_gestionnaire(p_family_id uuid, p_uid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.family_members
    where family_id = p_family_id and user_id = p_uid and role = 'admin'
  ) then
    raise exception 'Réservé aux gestionnaires de la famille.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function private.exiger_gestionnaire(uuid, uuid) from public, anon, authenticated;


-- ---------------------------------------------------------
-- 1. Nommer ou retirer un gestionnaire
-- ---------------------------------------------------------
create function public.set_member_role(p_family_id uuid, p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid         uuid := auth.uid();
  v_role_actuel text;
  v_nb_admins   int;
begin
  if v_uid is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'member') then
    raise exception 'Rôle inconnu' using errcode = '22023';
  end if;

  -- Verrou sur la famille : les changements passent un par un
  perform 1 from public.families where id = p_family_id for update;

  perform private.exiger_gestionnaire(p_family_id, v_uid);

  select role into v_role_actuel
  from public.family_members
  where family_id = p_family_id and user_id = p_user_id;

  if v_role_actuel is null then
    raise exception 'Cette personne ne fait pas partie de la famille.' using errcode = 'PN009';
  end if;

  -- Rien à changer
  if v_role_actuel = p_role then
    return;
  end if;

  select count(*) into v_nb_admins
  from public.family_members
  where family_id = p_family_id and role = 'admin';

  if p_role = 'admin' and v_nb_admins >= 2 then
    raise exception 'La famille a déjà 2 gestionnaires.' using errcode = 'PN006';
  end if;

  if p_role = 'member' and v_nb_admins <= 1 then
    raise exception 'La famille doit garder au moins un gestionnaire.' using errcode = 'PN007';
  end if;

  update public.family_members
  set role = p_role
  where family_id = p_family_id and user_id = p_user_id;
end;
$$;


-- ---------------------------------------------------------
-- 2. Retirer un membre (par un gestionnaire)
-- ---------------------------------------------------------
create function public.remove_member(p_family_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_role text;
begin
  if v_uid is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;

  perform 1 from public.families where id = p_family_id for update;

  perform private.exiger_gestionnaire(p_family_id, v_uid);

  if p_user_id = v_uid then
    raise exception 'Pour toi-même, utilise « Quitter la famille ».' using errcode = 'PN010';
  end if;

  select role into v_role
  from public.family_members
  where family_id = p_family_id and user_id = p_user_id;

  if v_role is null then
    raise exception 'Cette personne ne fait pas partie de la famille.' using errcode = 'PN009';
  end if;

  if v_role = 'admin' then
    raise exception 'Retire-lui d''abord le rôle de gestionnaire.' using errcode = 'PN008';
  end if;

  delete from public.family_members
  where family_id = p_family_id and user_id = p_user_id;
end;
$$;


-- ---------------------------------------------------------
-- 3. Quitter la famille (soi-même)
-- ---------------------------------------------------------
create function public.leave_family(p_family_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid         uuid := auth.uid();
  v_role        text;
  v_nb_membres  int;
  v_nb_admins   int;
begin
  if v_uid is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;

  perform 1 from public.families where id = p_family_id for update;

  select role into v_role
  from public.family_members
  where family_id = p_family_id and user_id = v_uid;

  if v_role is null then
    raise exception 'Tu ne fais pas partie de cette famille.' using errcode = 'PN009';
  end if;

  select count(*), count(*) filter (where role = 'admin')
  into v_nb_membres, v_nb_admins
  from public.family_members
  where family_id = p_family_id;

  if v_nb_membres = 1 then
    raise exception 'Tu es le dernier membre de la famille.' using errcode = 'PN011';
  end if;

  if v_role = 'admin' and v_nb_admins = 1 then
    raise exception 'Nomme d''abord un autre gestionnaire.' using errcode = 'PN007';
  end if;

  delete from public.family_members
  where family_id = p_family_id and user_id = v_uid;
end;
$$;


-- ---------------------------------------------------------
-- 4. Droits d'exécution : personnes connectées uniquement
-- ---------------------------------------------------------
revoke execute on function public.set_member_role(uuid, uuid, text) from public, anon;
revoke execute on function public.remove_member(uuid, uuid)          from public, anon;
revoke execute on function public.leave_family(uuid)                 from public, anon;

grant execute on function public.set_member_role(uuid, uuid, text) to authenticated;
grant execute on function public.remove_member(uuid, uuid)          to authenticated;
grant execute on function public.leave_family(uuid)                 to authenticated;