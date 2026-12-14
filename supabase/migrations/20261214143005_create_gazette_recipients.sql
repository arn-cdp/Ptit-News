-- =========================================================
-- Migration : destinataires de la gazette (#4 bis)
-- Qui reçoit la gazette, et comment. Données personnelles :
-- accès réservé aux gestionnaires (règles en #6).
-- =========================================================

-- 1. La table
create table public.gazette_recipients (
  id uuid primary key default gen_random_uuid(),

  -- Famille concernée. Famille supprimée = destinataires supprimés.
  family_id uuid not null references public.families (id) on delete cascade,

  -- Nom affiché sur l'enveloppe ou dans l'e-mail : « Mamie Jeanne »
  name text not null check (char_length(btrim(name)) between 1 and 80),

  -- Mode de réception : PDF par e-mail, ou papier par courrier
  delivery text not null check (delivery in ('email', 'postal')),

  -- Adresse e-mail : vérification simple de la forme
  email text check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),

  -- Adresse postale complète, sur plusieurs lignes
  postal_address text check (char_length(postal_address) <= 300),

  -- Lien facultatif vers un membre qui a un compte.
  -- Compte supprimé = le destinataire reste, le lien devient vide.
  member_id uuid references public.profiles (id) on delete set null,

  created_at timestamptz not null default now(),

  -- L'adresse qui correspond au mode est obligatoire
  constraint gazette_recipients_address_check check (
    (delivery = 'email'  and email is not null)
    or
    (delivery = 'postal' and postal_address is not null)
  ),

  -- Un même membre ne peut être destinataire qu'une fois par famille
  constraint gazette_recipients_member_unique unique (family_id, member_id)
);

comment on table public.gazette_recipients is
  'Destinataires de la gazette (e-mail ou courrier). Données personnelles : gestionnaires uniquement.';

-- 2. Porte fermée tant que les règles (#6) ne sont pas écrites
alter table public.gazette_recipients enable row level security;

-- 3. Droits par colonne
revoke all on public.gazette_recipients from anon, authenticated;

grant select, delete on public.gazette_recipients to authenticated;

grant insert (family_id, name, delivery, email, postal_address, member_id)
  on public.gazette_recipients to authenticated;

-- On ne peut pas déplacer un destinataire vers une autre famille
grant update (name, delivery, email, postal_address, member_id)
  on public.gazette_recipients to authenticated;