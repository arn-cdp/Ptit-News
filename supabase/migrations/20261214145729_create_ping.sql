-- =========================================================
-- Migration : fonction ping (#9)
-- Appelée tous les 3 jours par GitHub Actions pour éviter
-- la mise en pause du projet (offre gratuite, 7 jours).
-- Ne lit aucune donnée : ouverte aux visiteurs sans risque.
-- =========================================================

create function public.ping()
returns text
language sql
stable
set search_path = ''
as $$
  select 'pong'::text;
$$;

comment on function public.ping() is
  'Anti-pause : appelée par .github/workflows/ping-supabase.yml. Ne révèle rien.';

revoke execute on function public.ping() from public;
grant  execute on function public.ping() to anon, authenticated;