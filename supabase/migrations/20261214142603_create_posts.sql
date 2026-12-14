-- =========================================================
-- Migration : posts (#4)
-- Une photo obligatoire + une légende, rattachés à un mois.
-- =========================================================

-- 1. La table
create table public.posts (
  id uuid primary key default gen_random_uuid(),

  -- Famille où le post est publié. Famille supprimée = posts supprimés.
  family_id uuid not null references public.families (id) on delete cascade,

  -- Auteur : rempli automatiquement avec la personne connectée.
  -- Compte supprimé = ses posts supprimés.
  author_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,

  -- Légende : 1 à 300 caractères, sans compter les espaces autour
  caption text not null check (char_length(btrim(caption)) between 1 and 300),

  -- Chemin de la photo dans le stockage : obligatoire,
  -- et forcément dans le dossier de la famille du post
  photo_path text not null
    check (photo_path like family_id::text || '/%'),

  -- Mois de la gazette : le 1er du mois, à l'heure de Paris
  issue_month date not null
    default (date_trunc('month', now() at time zone 'Europe/Paris'))::date,

  created_at timestamptz not null default now()
);

comment on table public.posts is
  'Un post = une photo + une légende, publiés dans une famille pour un mois donné.';

-- Index : afficher vite le mur et la gazette d'une famille pour un mois
create index posts_family_month_idx
  on public.posts (family_id, issue_month, created_at desc);

-- 2. Porte fermée tant que les règles (#6) ne sont pas écrites
alter table public.posts enable row level security;

-- 3. Droits par colonne : moindre privilège
revoke all on public.posts from anon, authenticated;

-- Lire et supprimer (la RLS dira quelles lignes)
grant select, delete on public.posts to authenticated;

-- Créer : seulement ces colonnes.
-- author_id, issue_month et created_at sont toujours remplis par la base.
grant insert (id, family_id, caption, photo_path) on public.posts to authenticated;

-- Modifier : seulement la légende
grant update (caption) on public.posts to authenticated;