"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { lireFamilleActive } from "@/lib/famille-active";
import { BUCKET_PHOTOS, cheminMiniature, cheminPhoto } from "@/lib/photos";

export type ResultatPublication = { ok: true } | { ok: false; message: string };

const FORMAT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Crée le post, une fois la photo envoyée dans le stockage par le navigateur (issue #47)
export async function publierPost(donnees: {
  idPost: string;
  idFamille: string;
  legende: string;
}): Promise<ResultatPublication> {
  const legende = donnees.legende.trim();
  const { idPost, idFamille } = donnees;

  if (!FORMAT_UUID.test(idPost) || !FORMAT_UUID.test(idFamille)) {
    return { ok: false, message: "La publication n’a pas marché. Réessaie." };
  }

  const supabase = await createClient();
  const chemin = cheminPhoto(idFamille, idPost);

  // En cas de refus, la photo déjà envoyée ne doit pas rester seule dans le stockage
  async function echec(message: string): Promise<ResultatPublication> {
    await supabase.storage.from(BUCKET_PHOTOS).remove([chemin, cheminMiniature(chemin)]);
    return { ok: false, message };
  }

  // 1. Légende : 1 à 300 caractères (la base revérifie)
  if (legende.length < 1 || legende.length > 300) {
    return echec("La légende doit faire entre 1 et 300 caractères.");
  }

  // 2. La famille doit être l'une des siennes
  const { familles } = await lireFamilleActive();
  if (!familles.some((f) => f.id === idFamille)) {
    return echec("Tu ne fais plus partie de cette famille.");
  }

  // 3. Création du post (auteur et mois sont remplis par la base)
  const { error } = await supabase
    .from("posts")
    .insert({ id: idPost, family_id: idFamille, caption: legende, photo_path: chemin });

  // 23505 : ce post existe déjà (double envoi) : c'est réussi
  if (error && error.code !== "23505") {
    if (error.code === "42501") return echec("Tu ne fais plus partie de cette famille.");
    if (error.code === "23514") return echec("La légende doit faire entre 1 et 300 caractères.");
    return echec("La publication n’a pas marché. Réessaie dans un instant.");
  }

  // 4. Le mur sera à jour ; c'est le formulaire qui y retourne, après s'être vidé
  revalidatePath("/");
  return { ok: true };
}
