-- =========================================================
-- Migration : créer, rejoindre, régénérer (#7)
-- Fonctions security definer : elles font tout d'un bloc,
-- avec des contrôles explicites.
-- =========================================================


-- =========================================================
-- 1. Journal des codes ratés (anti-force brute)
-- =========================================================
create table public.failed_join_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

comment on table public.failed_join_attempts is
  'Codes d''invitation faux, pour limiter les essais (anti-force brute). Jamais lu par l''appli.';

create index failed_join_attempts_user_time_idx
  on public.failed_join_attempts (user_id, attempted_at);

-- Personne n'y accède via l'API : seule join_family() l'utilise
alter table public.failed_join_attempts enable row level security;
revoke all on public.failed_join_attempts from anon, authenticated;


-- =========================================================
-- 2. Créer une famille (le créateur devient gestionnaire)
-- =========================================================
create function public.create_family(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_family_id uuid;
  v_attempts  int  := 0;
begin
  -- Il faut être connecté
  if v_uid is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;

  -- Insérer la famille, en réessayant si le code tiré existe déjà
  loop
    begin
      insert into public.families (name, created_by)
      values (btrim(p_name), v_uid)
      returning id into v_family_id;
      exit;  -- succès : on sort de la boucle
    exception when unique_violation then
      v_attempts := v_attempts + 1;
      if v_attempts >= 5 then
        raise;  -- vraiment pas de chance : on abandonne
      end if;
    end;
  end loop;

  -- Le créateur devient gestionnaire
  insert into public.family_members (family_id, user_id, role)
  values (v_family_id, v_uid, 'admin');

  return v_family_id;
end;
$$;


-- =========================================================
-- 3. Rejoindre une famille avec un code
--    Renvoie l'id de la famille, ou null si le code est faux.
-- =========================================================
create function public.join_family(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_code      text;
  v_family_id uuid;
  v_failures  int;
begin
  if v_uid is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;

  -- Anti-force brute : 5 codes faux maximum en 15 minutes
  select count(*) into v_failures
  from public.failed_join_attempts
  where user_id = v_uid
    and attempted_at > now() - interval '15 minutes';

  if v_failures >= 5 then
    raise exception 'Trop de tentatives, réessaie dans 15 minutes';
  end if;

  -- Normaliser : « mrt-4k2 » devient « MRT4K2 »
  v_code := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));

  select id into v_family_id
  from public.families
  where invite_code = v_code;

  -- Code faux : on note l'essai et on renvoie null.
  -- Pas de raise ici, sinon l'enregistrement serait annulé.
  if v_family_id is null then
    insert into public.failed_join_attempts (user_id) values (v_uid);
    return null;
  end if;

  -- Code bon : on devient membre (rien ne change si on l'est déjà)
  insert into public.family_members (family_id, user_id, role)
  values (v_family_id, v_uid, 'member')
  on conflict (family_id, user_id) do nothing;

  return v_family_id;
end;
$$;


-- =========================================================
-- 4. Régénérer le code (gestionnaires uniquement)
--    Utile si le code a circulé trop largement.
-- =========================================================
create function public.regenerate_invite_code(p_family_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code     text;
  v_attempts int := 0;
begin
  if not public.is_admin(p_family_id) then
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


-- =========================================================
-- 5. Droits d'exécution : utilisateurs connectés uniquement
-- =========================================================
revoke execute on function public.create_family(text)          from public, anon;
revoke execute on function public.join_family(text)            from public, anon;
revoke execute on function public.regenerate_invite_code(uuid) from public, anon;

grant execute on function public.create_family(text)          to authenticated;
grant execute on function public.join_family(text)            to authenticated;
grant execute on function public.regenerate_invite_code(uuid) to authenticated;