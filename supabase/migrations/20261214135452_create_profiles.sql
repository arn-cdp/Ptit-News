-- =========================================================
-- Migration : table des profils (#2)
-- Un profil par compte, avec ce que la famille peut voir.
-- =========================================================

-- 1. La table
create table public.profiles (
  -- Même identifiant que le compte Supabase.
  -- Si le compte est supprimé, le profil l'est aussi.
  id uuid primary key references auth.users (id) on delete cascade,

  -- Prénom affiché dans l'appli et la gazette.
  -- Vide à la création, rempli à l'écran « Bienvenue ».
  first_name text check (char_length(first_name) between 1 and 50),

  -- Chemin de la photo de profil dans le stockage (ajouté en #8).
  avatar_path text,

  -- Date de création, remplie automatiquement.
  created_at timestamptz not null default now()
);

comment on table public.profiles is
  'Profil public de chaque compte : prénom et photo, visibles par la famille.';

-- 2. Fermer la porte tout de suite : aucune lecture ni écriture
--    via l'API tant que les règles (#6) ne sont pas écrites.
alter table public.profiles enable row level security;

-- 3. La fonction qui crée le profil d'un nouveau compte
create function public.handle_new_user()
returns trigger
language plpgsql
security definer        -- s'exécute avec les droits du créateur
set search_path = ''    -- verrou : noms complets obligatoires
as $$
begin
  insert into public.profiles (id)
  values (new.id);      -- "new" = le compte qui vient d'être créé
  return new;
end;
$$;

-- 4. Le déclencheur : à chaque nouveau compte, lancer la fonction
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();