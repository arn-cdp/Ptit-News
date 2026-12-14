-- =========================================================
-- Migration : règles de sécurité RLS (#6)
-- Principe : tout est fermé, on n'ouvre que le nécessaire.
-- =========================================================


-- =========================================================
-- PROFILES
-- =========================================================

-- Droits par colonne
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (first_name, avatar_path) on public.profiles to authenticated;

-- Lire : son profil, et ceux des personnes de ses familles
create policy "profiles: lire soi-même et sa famille"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or public.shares_family_with(id)
  );

-- Modifier : uniquement son propre profil
create policy "profiles: modifier le sien"
  on public.profiles for update
  to authenticated
  using      (id = (select auth.uid()))
  with check (id = (select auth.uid()));


-- =========================================================
-- FAMILIES
-- =========================================================

revoke all on public.families from anon, authenticated;
grant select on public.families to authenticated;
grant update (name) on public.families to authenticated;
-- Pas d'insert : la création passe par create_family() (#7)

-- Lire : ses familles uniquement
create policy "families: lire les siennes"
  on public.families for select
  to authenticated
  using (public.is_member(id));

-- Renommer : gestionnaires uniquement
create policy "families: renommer si gestionnaire"
  on public.families for update
  to authenticated
  using      (public.is_admin(id))
  with check (public.is_admin(id));


-- =========================================================
-- FAMILY_MEMBERS
-- =========================================================

revoke all on public.family_members from anon, authenticated;
grant select, delete on public.family_members to authenticated;
grant update (role) on public.family_members to authenticated;
-- Pas d'insert : rejoindre passe par join_family() (#7)

-- Lire : les membres de ses familles
create policy "family_members: lire ceux de ses familles"
  on public.family_members for select
  to authenticated
  using (public.is_member(family_id));

-- Changer un rôle : gestionnaires uniquement
create policy "family_members: changer le rôle si gestionnaire"
  on public.family_members for update
  to authenticated
  using      (public.is_admin(family_id))
  with check (public.is_admin(family_id));

-- Supprimer : quitter soi-même, ou être retiré par un gestionnaire
create policy "family_members: quitter ou retirer"
  on public.family_members for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_admin(family_id)
  );


-- =========================================================
-- POSTS
-- (droits par colonne déjà posés en #4)
-- =========================================================

-- Lire : les posts de ses familles
create policy "posts: lire ceux de ses familles"
  on public.posts for select
  to authenticated
  using (public.is_member(family_id));

-- Publier : dans une de ses familles, et en son propre nom
create policy "posts: publier dans sa famille"
  on public.posts for insert
  to authenticated
  with check (
    public.is_member(family_id)
    and author_id = (select auth.uid())
  );

-- Modifier la légende : l'auteur uniquement
create policy "posts: modifier les siens"
  on public.posts for update
  to authenticated
  using      (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

-- Supprimer : l'auteur, ou un gestionnaire (modération)
create policy "posts: supprimer les siens ou modérer"
  on public.posts for delete
  to authenticated
  using (
    author_id = (select auth.uid())
    or public.is_admin(family_id)
  );


-- =========================================================
-- GAZETTE_RECIPIENTS (données personnelles)
-- (droits par colonne déjà posés en #4 bis)
-- =========================================================

-- Tout (lire, créer, modifier, supprimer) : gestionnaires uniquement
create policy "gazette_recipients: gestionnaires uniquement"
  on public.gazette_recipients for all
  to authenticated
  using      (public.is_admin(family_id))
  with check (public.is_admin(family_id));