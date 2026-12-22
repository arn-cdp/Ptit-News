import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { BUCKET_PHOTOS } from "@/lib/photos";
import { premierJour } from "@/lib/mois";
import type { Textes } from "./textes.ts";

// Les données d'un numéro (L4-05) : les posts du mois, du plus ancien au plus récent,
// avec un identifiant court (p1, p2…) que l'IA utilise à la place des vrais textes.
// Toujours lues avec le client de la personne connectée : la RLS s'applique.

export const BUCKET_GAZETTES = "gazettes";

export type PhotoGazette = {
  id: string; // p1, p2…
  idPost: string;
  chemin: string; // dans le bucket « photos »
  creeLe: string;
};

// « 2026-12-13T09:12:00Z » → « 13 décembre » (heure de Paris)
export function dateGazette(date: string) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" }).format(
    new Date(date)
  );
}

// Le dossier d'un numéro dans le bucket « gazettes » : {family_id}/{AAAA-MM}
export function dossierGazette(idFamille: string, mois: string) {
  return `${idFamille}/${mois}`;
}

export async function lirePostsDuMois(supabase: SupabaseClient<Database>, idFamille: string, mois: string) {
  const { data, error } = await supabase
    .from("posts")
    .select("id, caption, photo_path, created_at, profiles(first_name)")
    .eq("family_id", idFamille)
    .eq("issue_month", premierJour(mois))
    .order("created_at", { ascending: true });
  if (error) throw new Error("Lecture des posts du mois impossible.");

  const photos: PhotoGazette[] = [];
  const textes: Textes = {};
  (data ?? []).forEach((post, i) => {
    const id = `p${i + 1}`;
    photos.push({ id, idPost: post.id, chemin: post.photo_path, creeLe: post.created_at });
    textes[id] = {
      legende: post.caption,
      prenom: post.profiles?.first_name ?? "",
      date: dateGazette(post.created_at),
    };
  });
  return { photos, textes };
}

// Largeur et hauteur d'un JPEG, lues dans son en-tête (sans décoder l'image)
export function dimensionsJpeg(octets: Uint8Array): { largeur: number; hauteur: number } | null {
  let i = 2;
  while (i + 9 < octets.length) {
    if (octets[i] !== 0xff) return null;
    const marqueur = octets[i + 1];
    const longueur = (octets[i + 2] << 8) | octets[i + 3];
    // Marqueurs SOF0 à SOF15 (sauf DHT, JPG, DAC) : ils portent les dimensions
    if (marqueur >= 0xc0 && marqueur <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marqueur)) {
      return { hauteur: (octets[i + 5] << 8) | octets[i + 6], largeur: (octets[i + 7] << 8) | octets[i + 8] };
    }
    i += 2 + longueur;
  }
  return null;
}

// Télécharge une photo du mois (en taille réelle) avec ses dimensions
export async function telechargerPhoto(supabase: SupabaseClient<Database>, chemin: string) {
  const { data, error } = await supabase.storage.from(BUCKET_PHOTOS).download(chemin);
  if (error || !data) throw new Error("Une photo du mois n’a pas pu être lue.");
  const octets = new Uint8Array(await data.arrayBuffer());
  return { octets, dimensions: dimensionsJpeg(octets) };
}
