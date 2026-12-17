-- Le profil reprend désormais le prénom saisi à l'inscription.
-- Le prénom arrive dans les métadonnées du compte (raw_user_meta_data),
-- sous la clé 'first_name'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer        -- s'exécute avec les droits du créateur
set search_path = ''    -- verrou : noms complets obligatoires
as $$
begin
  insert into public.profiles (id, first_name)
  values (
    new.id,
    -- Les métadonnées viennent de l'utilisateur : on nettoie.
    -- trim enlève les espaces, left coupe à 40 caractères,
    -- nullif transforme un texte vide en "pas de prénom".
    nullif(left(trim(new.raw_user_meta_data ->> 'first_name'), 40), '')
  );
  return new;
end;
$$;