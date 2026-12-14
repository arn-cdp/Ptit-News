-- =========================================================
-- Migration : familles et membres (#3)
-- Une personne peut appartenir à plusieurs familles.
-- =========================================================

-- 1. Générateur de code d'invitation
--    6 caractères parmi 32 (sans 0, O, 1, I), hasard cryptographique.
create function public.generate_invite_code()
returns text
language plpgsql
volatile                 -- résultat différent à chaque appel
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(6);  -- 6 octets aléatoires
  code text := '';
begin
  for i in 0..5 loop
    -- chaque octet (0-255) est ramené à une position entre 1 et 32
    code := code || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return code;
end;
$$;

-- Personne ne peut l'appeler depuis l'API : moindre privilège.
revoke execute on function public.generate_invite_code() from public, anon, authenticated;

-- 2. Table des familles
create table public.families (
  id uuid primary key default gen_random_uuid(),

  -- Nom affiché : « Famille Martin »
  name text not null check (char_length(name) between 1 and 60),

  -- Code pour rejoindre la famille, unique, généré automatiquement
  invite_code text not null unique
    default public.generate_invite_code()
    check (invite_code ~ '^[A-HJ-NP-Z2-9]{6}$'),

  -- Qui l'a créée. Si son compte est supprimé, la famille reste.
  created_by uuid references public.profiles (id) on delete set null,

  created_at timestamptz not null default now()
);

comment on table public.families is
  'Une famille = un groupe qui partage un mur et une gazette.';

-- 3. Table de liaison : qui est dans quelle famille, avec quel rôle
create table public.family_members (
  family_id uuid not null references public.families (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,

  -- admin = gestionnaire de la gazette, member = membre simple
  role text not null default 'member' check (role in ('admin', 'member')),

  joined_at timestamptz not null default now(),

  -- Une personne ne peut être qu'une fois dans une même famille
  primary key (family_id, user_id)
);

comment on table public.family_members is
  'Appartenance d''une personne à une famille, avec son rôle.';

-- Index : retrouver vite les familles d'une personne
create index family_members_user_id_idx on public.family_members (user_id);

-- 4. Porte fermée tant que les règles (#6) ne sont pas écrites
alter table public.families       enable row level security;
alter table public.family_members enable row level security;