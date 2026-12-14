-- =========================================================
-- Migration : stockage des photos et avatars (#8)
-- Buckets privés + RLS sur storage.objects.
-- =========================================================


-- =========================================================
-- 1. Les deux buckets (privés, limités en taille et en type)
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('photos',  'photos',  false, 10485760,   -- 10 Mo
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  ('avatars', 'avatars', false, 5242880,    -- 5 Mo
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);


-- =========================================================
-- 2. Lire le premier dossier d'un chemin, sans planter
--    « 3f2a.../photo.jpg » → l'uuid 3f2a...
--    « vacances/photo.jpg » → null (donc refus)
-- =========================================================
create function public.storage_folder_uuid(p_name text)
returns uuid
language plpgsql
stable
set search_path = ''
as $$
begin
  return (storage.foldername(p_name))[1]::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

revoke execute on function public.storage_folder_uuid(text) from public, anon;
grant  execute on function public.storage_folder_uuid(text) to authenticated;


-- =========================================================
-- 3. PHOTOS : dossier = id de la famille
-- =========================================================

-- Voir : membres de la famille
create policy "photos: voir celles de ses familles"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'photos'
    and public.is_member(public.storage_folder_uuid(name))
  );

-- Envoyer : membres, dans le dossier de leur famille
create policy "photos: envoyer dans sa famille"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'photos'
    and public.is_member(public.storage_folder_uuid(name))
  );

-- Supprimer : l'auteur de l'envoi, ou un gestionnaire
create policy "photos: supprimer les siennes ou modérer"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'photos'
    and (
      owner_id = (select auth.uid())::text
      or public.is_admin(public.storage_folder_uuid(name))
    )
  );

-- Pas de policy update : une photo publiée ne peut pas être remplacée.


-- =========================================================
-- 4. AVATARS : dossier = id de la personne
-- =========================================================

-- Voir : le sien, et ceux des personnes de ses familles
create policy "avatars: voir le sien et ceux de sa famille"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'avatars'
    and (
      public.storage_folder_uuid(name) = (select auth.uid())
      or public.shares_family_with(public.storage_folder_uuid(name))
    )
  );

-- Envoyer, remplacer, supprimer : uniquement dans son propre dossier
create policy "avatars: envoyer le sien"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and public.storage_folder_uuid(name) = (select auth.uid())
  );

create policy "avatars: remplacer le sien"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and public.storage_folder_uuid(name) = (select auth.uid())
  )
  with check (
    bucket_id = 'avatars'
    and public.storage_folder_uuid(name) = (select auth.uid())
  );

create policy "avatars: supprimer le sien"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and public.storage_folder_uuid(name) = (select auth.uid())
  );