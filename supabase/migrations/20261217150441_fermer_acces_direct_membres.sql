-- =========================================================
-- Recette L2 : les changements de rôle et les départs passent
-- uniquement par set_member_role, remove_member et leave_family,
-- qui garantissent entre 1 et 2 gestionnaires par famille.
-- =========================================================

-- 1. On retire les accès directs du L1 (antérieurs à ces fonctions)
drop policy "family_members: changer le rôle si gestionnaire" on public.family_members;
drop policy "family_members: quitter ou retirer" on public.family_members;

revoke update (role) on public.family_members from authenticated;
revoke delete        on public.family_members from authenticated;

-- 2. Performance Advisor : index sur les clés étrangères sans index
create index posts_author_id_idx on public.posts (author_id);
create index gazette_recipients_member_id_idx on public.gazette_recipients (member_id);