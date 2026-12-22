import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

// Fonctions communes pour les photos des posts (issue #45), sur le modèle de lib/avatars.ts.
// Utilisable côté serveur comme côté navigateur.

export const BUCKET_PHOTOS = "photos";

// Le chemin d'une photo : {family_id}/{post_id}.jpg
// (la base exige que la photo soit dans le dossier de la famille du post)
export function cheminPhoto(idFamille: string, idPost: string) {
  return `${idFamille}/${idPost}.jpg`;
}

// La miniature du mur, rangée à côté de la photo : {family_id}/{post_id}-mini.jpg
export function cheminMiniature(chemin: string) {
  return chemin.replace(/\.jpg$/, "-mini.jpg");
}

// URL des miniatures pour le mur. Les posts publiés avant la miniature (L3)
// n'en ont pas : on prend alors la photo en taille réelle.
export async function urlsMiniatures(
  supabase: SupabaseClient<Database>,
  chemins: (string | null | undefined)[]
) {
  const liste = chemins.filter((c): c is string => !!c);
  const minis = await urlsPhotos(supabase, liste.map(cheminMiniature));
  const urls = new Map<string, string>();
  const manquants: string[] = [];
  for (const c of liste) {
    const url = minis.get(cheminMiniature(c));
    if (url) urls.set(c, url);
    else manquants.push(c);
  }
  (await urlsPhotos(supabase, manquants)).forEach((url, c) => urls.set(c, url));
  return urls;
}

// Transforme une liste de chemins en URL temporaires (1 heure), en une seule requête
export async function urlsPhotos(
  supabase: SupabaseClient<Database>,
  chemins: (string | null | undefined)[]
) {
  const liste = chemins.filter((c): c is string => !!c);
  const urls = new Map<string, string>();
  if (liste.length === 0) return urls;

  const { data } = await supabase.storage.from(BUCKET_PHOTOS).createSignedUrls(liste, 60 * 60);
  data?.forEach((d) => {
    if (d.path && d.signedUrl) urls.set(d.path, d.signedUrl);
  });
  return urls;
}
