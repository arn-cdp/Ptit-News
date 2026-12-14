-- =========================================================
-- Migration : fonctions d'aide pour la RLS (#5)
-- Elles lisent family_members sans passer par la RLS,
-- pour éviter la récursion infinite dans les règles.
-- Elles ne répondent que oui/non, sur la personne connectée.
-- =========================================================

-- 1. Suis-je membre de cette famille ?
create function public.is_member(p_family_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.family_members
    where family_id = p_family_id
      and user_id = auth.uid()
  );
$$;

-- 2. Suis-je gestionnaire de cette famille ?
create function public.is_admin(p_family_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.family_members
    where family_id = p_family_id
      and user_id = auth.uid()
      and role = 'admin'
  );
$$;

-- 3. Ai-je au moins une famille en commun avec cette personne ?
create function public.shares_family_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.family_members as me
    join public.family_members as other
      on other.family_id = me.family_id
    where me.user_id    = auth.uid()
      and other.user_id = p_user_id
  );
$$;

-- 4. Droits d'exécution : utilisateurs connectés uniquement
revoke execute on function public.is_member(uuid)          from public, anon;
revoke execute on function public.is_admin(uuid)           from public, anon;
revoke execute on function public.shares_family_with(uuid) from public, anon;

grant execute on function public.is_member(uuid)          to authenticated;
grant execute on function public.is_admin(uuid)           to authenticated;
grant execute on function public.shares_family_with(uuid) to authenticated;