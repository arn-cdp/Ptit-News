"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { BUCKET_PHOTOS, cheminMiniature } from "@/lib/photos";

export type ResultatPost = { ok: boolean; message?: string };

// Modifier sa légende (issue #51). La base n'autorise que l'auteur.
export async function modifierLegende(idPost: string, legendeBrute: string): Promise<ResultatPost> {
  const legende = legendeBrute.trim();
  if (legende.length < 1 || legende.length > 300) {
    return { ok: false, message: "La légende doit faire entre 1 et 300 caractères." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .update({ caption: legende })
    .eq("id", idPost)
    .select("id");

  if (error) return { ok: false, message: "La modification n’a pas marché. Réessaie." };
  // Aucune ligne modifiée : la RLS a refusé (pas l'auteur) ou le post n'existe plus
  if (!data || data.length === 0) {
    return { ok: false, message: "Tu ne peux modifier que tes propres posts." };
  }

  revalidatePath("/");
  return { ok: true };
}

// Supprimer un post (issue #52) : l'auteur, ou un gestionnaire (modération).
// D'abord la ligne, puis la photo du stockage.
export async function supprimerPost(idPost: string): Promise<ResultatPost> {
  const supabase = await createClient();

  // Le chemin de la photo, avant que la ligne disparaisse
  const { data: post } = await supabase.from("posts").select("photo_path").eq("id", idPost).maybeSingle();
  if (!post) return { ok: false, message: "Ce post n’existe plus." };

  const { data, error } = await supabase.from("posts").delete().eq("id", idPost).select("id");
  if (error) return { ok: false, message: "La suppression n’a pas marché. Réessaie." };
  if (!data || data.length === 0) {
    return { ok: false, message: "Seuls l’auteur et les gestionnaires peuvent supprimer ce post." };
  }

  // La photo ne sert plus à rien
  await supabase.storage.from(BUCKET_PHOTOS).remove([post.photo_path, cheminMiniature(post.photo_path)]);

  revalidatePath("/");
  return { ok: true };
}
