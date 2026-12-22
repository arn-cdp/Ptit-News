-- =========================================================
-- L4-05 : la gazette magazine
--   table gazettes            un numéro par famille et par mois
--   reserver_composition()    5 compositions par mois au maximum
--   bucket gazettes           dessins, images des pages, PDF
-- Droits (choix C15) : composer, corriger, valider = gestionnaire ;
-- lire un numéro validé = tous les membres.
-- Un numéro validé ne change plus (choix C13).
-- Codes d'erreur :
--   42501 réservé aux gestionnaires   PN012 5 compositions ce mois-ci
--   PN013 numéro déjà validé          PN014 mois hors de la vie de la famille
-- =========================================================


-- ---------------------------------------------------------
-- 1. La table
-- ---------------------------------------------------------
create table public.gazettes (
  id uuid primary key default gen_random_uuid(),

  family_id uuid not null references public.families (id) on delete cascade,

  -- Mois du numéro : le 1er du mois, comme posts.issue_month
  issue_month date not null check (extract(day from issue_month) = 1),

  -- en_cours : composition en route · a_relire : prêt pour le gestionnaire
  -- valide : figé, lisible par tous · erreur : une étape a échoué, on peut reprendre
  statut text not null default 'en_cours'
    check (statut in ('en_cours', 'a_relire', 'valide', 'erreur')),

  -- Étape en cours de la composition (choix C10 : une requête par étape)
  etape text not null default 'histoire'
    check (etape in ('histoire', 'dessins', 'outils', 'pages', 'relecture', 'fini')),

  -- Compteur des compositions du mois : modifiable seulement par reserver_composition()
  compositions integer not null default 0 check (compositions between 0 and 5),

  -- Résultats des étapes, enregistrés entre chaque requête
  histoire jsonb,  -- étape 1 : fil, titres, style des dessins, plan des pages
  dessins jsonb,   -- étape 2 : dessins générés et leur chemin dans le stockage
  outils jsonb,    -- étape 3 : palette, photos détourées
  pages jsonb,     -- étapes 4 et 5 : feuille de style et HTML de chaque page
  defauts jsonb,   -- derniers défauts relevés par les contrôles
  erreur text,     -- message clair de la dernière erreur (jamais de contenu de la famille)

  cout_estime numeric(8, 4) not null default 0, -- en dollars

  -- Fichiers finaux dans le bucket « gazettes »
  pdf_ecran text check (pdf_ecran like family_id::text || '/%'),
  pdf_imprimeur text check (pdf_imprimeur like family_id::text || '/%'),

  valide_le timestamptz,
  valide_par uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (family_id, issue_month)
);

comment on table public.gazettes is
  'Un numéro de la gazette : une famille, un mois, les résultats de chaque étape de composition.';

alter table public.gazettes enable row level security;

-- Droits par colonne : pas de création directe (seulement par reserver_composition),
-- et ni le compteur, ni la famille, ni le mois, ni la validation ne se modifient à la main.
revoke all on public.gazettes from anon, authenticated;
grant select on public.gazettes to authenticated;
grant update (statut, etape, histoire, dessins, outils, pages, defauts, erreur,
              cout_estime, pdf_ecran, pdf_imprimeur)
  on public.gazettes to authenticated;


-- ---------------------------------------------------------
-- 2. Règles d'accès (RLS)
-- ---------------------------------------------------------
create policy "gazettes: gestionnaires, ou numéro validé pour les membres"
  on public.gazettes for select
  to authenticated
  using (
    private.is_admin(family_id)
    or (statut = 'valide' and private.is_member(family_id))
  );

create policy "gazettes: les gestionnaires composent"
  on public.gazettes for update
  to authenticated
  using (private.is_admin(family_id))
  with check (private.is_admin(family_id));


-- ---------------------------------------------------------
-- 3. Un numéro validé ne change plus ; la validation est datée et signée
-- ---------------------------------------------------------
create function private.proteger_gazette()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.statut = 'valide' then
    raise exception 'Ce numéro est validé : il ne change plus.' using errcode = 'PN013';
  end if;
  new.updated_at := now();
  if new.statut = 'valide' then
    new.valide_le := now();
    new.valide_par := auth.uid();
  end if;
  return new;
end;
$$;

create trigger gazettes_proteger
  before update on public.gazettes
  for each row execute function private.proteger_gazette();


-- ---------------------------------------------------------
-- 4. Réserver une composition (5 par mois et par famille, choix C14)
--    Crée le numéro s'il n'existe pas, sinon le remet à zéro.
--    Renvoie le nombre de compositions restantes ce mois-ci.
-- ---------------------------------------------------------
create function public.reserver_composition(p_family_id uuid, p_mois date)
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
  perform private.exiger_gestionnaire(p_family_id, auth.uid());

  select (date_trunc('month', created_at at time zone 'Europe/Paris'))::date
    into v_creation
    from public.families where id = p_family_id;
  if p_mois is null or extract(day from p_mois) <> 1 or p_mois < v_creation or p_mois > v_courant then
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


-- ---------------------------------------------------------
-- 5. Le stockage : bucket privé « gazettes »
--    Chemin : {family_id}/{AAAA-MM}/fichier
-- ---------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gazettes', 'gazettes', false, 52428800,   -- 50 Mo, le maximum de l'offre gratuite
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

-- Le numéro auquel appartient un fichier (null si le chemin est mal formé)
create function private.gazette_du_fichier(p_name text)
returns public.gazettes
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_famille uuid := public.storage_folder_uuid(p_name);
  v_mois date;
  v_gazette public.gazettes;
begin
  v_mois := to_date((storage.foldername(p_name))[2] || '-01', 'YYYY-MM-DD');
  select * into v_gazette from public.gazettes
    where family_id = v_famille and issue_month = v_mois;
  return v_gazette;
exception when others then
  return null;
end;
$$;

revoke all on function private.gazette_du_fichier(text) from public, anon, authenticated;

-- Lire : le gestionnaire voit tout ; les membres, les fichiers d'un numéro validé
create function public.gazette_fichier_lisible(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin(public.storage_folder_uuid(p_name))
      or coalesce((
           select g.statut = 'valide' and private.is_member(g.family_id)
           from private.gazette_du_fichier(p_name) g
         ), false);
$$;

-- Écrire : le gestionnaire, tant que le numéro n'est pas validé
create function public.gazette_fichier_modifiable(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin(public.storage_folder_uuid(p_name))
     and coalesce((select g.statut <> 'valide' from private.gazette_du_fichier(p_name) g), false);
$$;

revoke all on function public.gazette_fichier_lisible(text) from public, anon;
revoke all on function public.gazette_fichier_modifiable(text) from public, anon;
grant execute on function public.gazette_fichier_lisible(text) to authenticated;
grant execute on function public.gazette_fichier_modifiable(text) to authenticated;

create policy "gazettes: lire les fichiers"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'gazettes' and public.gazette_fichier_lisible(name));

create policy "gazettes: déposer un fichier"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'gazettes' and public.gazette_fichier_modifiable(name));

create policy "gazettes: remplacer un fichier"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'gazettes' and public.gazette_fichier_modifiable(name))
  with check (bucket_id = 'gazettes' and public.gazette_fichier_modifiable(name));

create policy "gazettes: supprimer un fichier"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'gazettes' and public.gazette_fichier_modifiable(name));
