-- =========================================================
-- P'tit News : remise à zéro complète de la base
--
-- ATTENTION : efface TOUT, sans retour possible : comptes (le tien compris), familles,
-- posts, numéros de la gazette, destinataires. À lancer dans le SQL Editor de Supabase.
--
-- AVANT : vider les fichiers. Supabase interdit de les effacer en SQL (ils resteraient
-- stockés sans être visibles). Dans Storage, pour chaque bucket (photos, avatars,
-- gazettes) : menu « ⋯ » du bucket → « Empty bucket ».
--
-- APRÈS : lancer environnement-de-test.sql pour recréer les comptes et les familles de test.
-- =========================================================

-- 1. Les fichiers doivent déjà être vidés (sinon le script s'arrête sans rien effacer)
do $$
begin
  if exists (select 1 from storage.objects where bucket_id in ('photos', 'avatars', 'gazettes')) then
    raise exception 'Il reste des fichiers : vide d’abord les buckets photos, avatars et gazettes dans Storage.';
  end if;
end;
$$;

-- 2. Les données, dans l'ordre, en une seule fois (tout ou rien)
begin;
delete from public.gazettes;
delete from public.gazette_recipients;
delete from public.posts;
delete from public.failed_join_attempts;
delete from public.family_members;
delete from public.families;
delete from private.administrateurs;
delete from public.profiles;
delete from auth.users;            -- efface aussi les sessions et les identités de connexion
commit;

-- 3. Bilan : tout doit être à 0
select 'comptes' as quoi, count(*) from auth.users
union all select 'profils', count(*) from public.profiles
union all select 'familles', count(*) from public.families
union all select 'membres', count(*) from public.family_members
union all select 'posts', count(*) from public.posts
union all select 'gazettes', count(*) from public.gazettes
union all select 'fichiers', count(*) from storage.objects where bucket_id in ('photos', 'avatars', 'gazettes');
