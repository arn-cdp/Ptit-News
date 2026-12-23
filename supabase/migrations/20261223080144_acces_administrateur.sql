-- =========================================================
-- Accès administrateur à la gazette de toutes les familles
--
-- L'administrateur de P'tit News compose la gazette de chaque famille sans en être membre.
-- Il peut LIRE ce qu'il faut pour composer (familles, prénoms, posts, photos) et
-- COMPOSER, corriger, valider les numéros. Il ne peut rien publier, modifier ni supprimer
-- d'autre : ni post, ni photo, ni membre.
--
-- La liste des administrateurs est dans le schéma private, invisible depuis l'appli :
-- on y ajoute quelqu'un seulement depuis le SQL Editor.
-- =========================================================

create table private.administrateurs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ajoute_le timestamptz not null default now()
);

comment on table private.administrateurs is
  'Comptes qui composent la gazette de toutes les familles. Modifiable seulement en SQL.';

revoke all on private.administrateurs from public, anon, authenticated;

-- La personne connectée est-elle administrateur ?
create function private.est_administrateur()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.administrateurs where user_id = (select auth.uid()));
$$;

revoke all on function private.est_administrateur() from public, anon;
grant execute on function private.est_administrateur() to authenticated;

-- ---------------------------------------------------------
-- 1. Lire ce qu'il faut pour composer (des règles en plus : elles s'ajoutent aux autres)
-- ---------------------------------------------------------
create policy "families: l'administrateur lit toutes les familles"
  on public.families for select
  to authenticated
  using (private.est_administrateur());

create policy "profiles: l'administrateur lit les prénoms"
  on public.profiles for select
  to authenticated
  using (private.est_administrateur());

create policy "posts: l'administrateur lit tous les posts"
  on public.posts for select
  to authenticated
  using (private.est_administrateur());

create policy "photos: l'administrateur voit toutes les photos"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'photos' and private.est_administrateur());

-- ---------------------------------------------------------
-- 2. Composer les numéros de toutes les familles
-- ---------------------------------------------------------
create policy "gazettes: l'administrateur lit tous les numéros"
  on public.gazettes for select
  to authenticated
  using (private.est_administrateur());

create policy "gazettes: l'administrateur compose"
  on public.gazettes for update
  to authenticated
  using (private.est_administrateur())
  with check (private.est_administrateur());

-- Réserver une composition : gestionnaire de la famille, ou administrateur
create or replace function public.reserver_composition(p_family_id uuid, p_mois date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_creation date;
  v_courant date := (date_trunc('month', now() at time zone 'Europe/Paris'))::date;
  v_gazette public.gazettes;
begin
  if not private.est_administrateur() then
    perform private.exiger_gestionnaire(p_family_id, auth.uid());
  end if;

  select (date_trunc('month', created_at at time zone 'Europe/Paris'))::date
    into v_creation
    from public.families where id = p_family_id;
  if v_creation is null or p_mois is null or extract(day from p_mois) <> 1
     or p_mois < v_creation or p_mois > v_courant then
    raise exception 'Ce mois n’est pas dans la vie de la famille.' using errcode = 'PN014';
  end if;

  insert into public.gazettes (family_id, issue_month)
  values (p_family_id, p_mois)
  on conflict (family_id, issue_month) do nothing;

  select * into v_gazette from public.gazettes
    where family_id = p_family_id and issue_month = p_mois
    for update;

  if v_gazette.statut = 'valide' then
    raise exception 'Ce numéro est validé : il ne change plus.' using errcode = 'PN013';
  end if;
  if v_gazette.compositions >= 5 then
    raise exception 'Les 5 compositions de ce mois sont utilisées.' using errcode = 'PN012';
  end if;

  update public.gazettes
     set compositions = compositions + 1,
         statut = 'en_cours', etape = 'histoire',
         histoire = null, dessins = null, outils = null, pages = null,
         defauts = null, erreur = null, pdf_ecran = null, pdf_imprimeur = null
   where id = v_gazette.id;

  return 5 - (v_gazette.compositions + 1);
end;
$$;

revoke all on function public.reserver_composition(uuid, date) from public, anon;
grant execute on function public.reserver_composition(uuid, date) to authenticated;

-- Les fichiers d'un numéro : l'administrateur les lit tous, et les dépose tant que
-- le numéro n'est pas validé (comme un gestionnaire)
create or replace function public.gazette_fichier_lisible(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.est_administrateur()
      or private.is_admin(public.storage_folder_uuid(p_name))
      or coalesce((
           select g.statut = 'valide' and private.is_member(g.family_id)
           from private.gazette_du_fichier(p_name) g
         ), false);
$$;

create or replace function public.gazette_fichier_modifiable(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (private.est_administrateur() or private.is_admin(public.storage_folder_uuid(p_name)))
     and coalesce((select g.statut <> 'valide' from private.gazette_du_fichier(p_name) g), false);
$$;
