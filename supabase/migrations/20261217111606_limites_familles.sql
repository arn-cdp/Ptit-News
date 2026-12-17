-- =========================================================
-- L2 #9 : limites de création et d'adhésion
--   - 1 famille créée par personne
--   - 2 familles maximum par personne
--   - refus clair si on est déjà membre
-- Codes d'erreur propres à P'tit News :
--   PN001 déjà 2 familles       PN002 déjà créé une famille
--   PN003 trop de codes faux    PN004 déjà membre
--   PN005 nom de famille invalide
-- =========================================================


-- ---------------------------------------------------------
-- 1. Une seule création par personne
--    Un index unique : la base refuse un 2e created_by
--    identique, même si deux demandes arrivent en même temps.
--    Les familles sans créateur (null) ne sont pas concernées.
-- ---------------------------------------------------------
create unique index families_un_createur
  on public.families (created_by)
  where created_by is not null;


-- ---------------------------------------------------------
-- 2. Deux familles maximum : un déclencheur sur family_members
-- ---------------------------------------------------------
create function private.verifier_limite_familles()
returns trigger
language plpgsql
security definer        -- compte toutes les adhésions, sans filtre RLS
set search_path = ''
as $$
declare
  v_nb int;
begin
  -- Verrou par personne : si deux demandes arrivent en même temps
  -- pour la même personne, la 2e attend que la 1re soit terminée.
  -- Il se libère tout seul à la fin de la transaction.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  -- Déjà membre de cette famille : on laisse passer,
  -- le « on conflict » de l'insertion s'en occupe.
  if exists (
    select 1 from public.family_members
    where family_id = new.family_id and user_id = new.user_id
  ) then
    return new;
  end if;

  select count(*) into v_nb
  from public.family_members
  where user_id = new.user_id;

  if v_nb >= 2 then
    raise exception 'Tu fais déjà partie de 2 familles, le maximum.'
      using errcode = 'PN001';
  end if;

  return new;
end;
$$;

-- Personne ne doit pouvoir l'appeler directement
revoke all on function private.verifier_limite_familles() from public, anon, authenticated;

create trigger limite_familles
  before insert on public.family_members
  for each row
  execute function private.verifier_limite_familles();


-- ---------------------------------------------------------
-- 3. create_family : nom vérifié, une seule création
-- ---------------------------------------------------------
create or replace function public.create_family(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := auth.uid();
  v_name       text := btrim(coalesce(p_name, ''));
  v_family_id  uuid;
  v_attempts   int  := 0;
  v_contrainte text;
begin
  -- Il faut être connecté
  if v_uid is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;

  -- Un nom entre 1 et 60 caractères
  if length(v_name) not between 1 and 60 then
    raise exception 'Le nom de la famille doit faire entre 1 et 60 caractères.'
      using errcode = 'PN005';
  end if;

  -- Une seule création par personne (message clair ;
  -- l'index unique reste le vrai garde-fou)
  if exists (select 1 from public.families where created_by = v_uid) then
    raise exception 'Tu as déjà créé une famille.' using errcode = 'PN002';
  end if;

  -- Insérer la famille, en réessayant si le code tiré existe déjà
  loop
    begin
      insert into public.families (name, created_by)
      values (v_name, v_uid)
      returning id into v_family_id;
      exit;  -- succès : on sort de la boucle
    exception when unique_violation then
      -- Quel index a refusé ? Le code d'invitation, ou le créateur ?
      get stacked diagnostics v_contrainte = constraint_name;
      if v_contrainte = 'families_un_createur' then
        raise exception 'Tu as déjà créé une famille.' using errcode = 'PN002';
      end if;
      v_attempts := v_attempts + 1;
      if v_attempts >= 5 then
        raise;  -- vraiment pas de chance : on abandonne
      end if;
    end;
  end loop;

  -- Le créateur devient gestionnaire
  -- (le déclencheur refuse s'il a déjà 2 familles : tout est alors annulé)
  insert into public.family_members (family_id, user_id, role)
  values (v_family_id, v_uid, 'admin');

  return v_family_id;
end;
$$;


-- ---------------------------------------------------------
-- 4. join_family : refus clair si déjà membre, code d'erreur
--    dédié pour l'anti-force brute
-- ---------------------------------------------------------
create or replace function public.join_family(p_code text)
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
    raise exception 'Trop de tentatives, réessaie dans 15 minutes.'
      using errcode = 'PN003';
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

  -- Déjà membre : on le dit clairement
  if exists (
    select 1 from public.family_members
    where family_id = v_family_id and user_id = v_uid
  ) then
    raise exception 'Tu fais déjà partie de cette famille.' using errcode = 'PN004';
  end if;

  -- Code bon : on devient membre
  -- (le déclencheur refuse si on a déjà 2 familles)
  insert into public.family_members (family_id, user_id, role)
  values (v_family_id, v_uid, 'member')
  on conflict (family_id, user_id) do nothing;

  return v_family_id;
end;
$$;