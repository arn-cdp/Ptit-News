"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { BUCKET_AVATARS } from "@/lib/avatars";

export type EtatPrenom = { erreur?: string; succes?: boolean; prenom?: string };

// Modifier son prénom
export async function modifierPrenom(_etat: EtatPrenom, formData: FormData): Promise<EtatPrenom> {
  const prenom = String(formData.get("prenom") ?? "").trim();
  if (!prenom) return { erreur: "Indique ton prénom.", prenom };
  if (prenom.length > 40) return { erreur: "40 caractères maximum.", prenom };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return { erreur: "Ta session a expiré. Reconnecte-toi.", prenom };

  const { error } = await supabase.from("profiles").update({ first_name: prenom }).eq("id", uid);
  if (error) return { erreur: "L'enregistrement n'a pas marché. Réessaie.", prenom };

  revalidatePath("/", "layout"); // le prénom apparaît sur plusieurs pages
  return { succes: true, prenom };
}

// Enregistrer la nouvelle photo (déjà déposée dans le stockage par le navigateur)
export async function enregistrerPhoto(chemin: string): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;

  // Le chemin doit être dans le dossier de la personne : uid/123456.jpg
  if (!uid || !new RegExp(`^${uid}/\\d+\\.jpg$`).test(chemin)) return { ok: false };

  const { data: profil } = await supabase.from("profiles").select("avatar_path").eq("id", uid).single();
  const ancien = profil?.avatar_path;

  const { error } = await supabase.from("profiles").update({ avatar_path: chemin }).eq("id", uid);
  if (error) return { ok: false };

  // L'ancienne photo ne sert plus : on la supprime (sans bloquer si ça échoue)
  if (ancien && ancien !== chemin) {
    await supabase.storage.from(BUCKET_AVATARS).remove([ancien]);
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

// Retirer sa photo (retour aux initiales)
export async function retirerPhoto(): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return { ok: false };

  const { data: profil } = await supabase.from("profiles").select("avatar_path").eq("id", uid).single();
  const { error } = await supabase.from("profiles").update({ avatar_path: null }).eq("id", uid);
  if (error) return { ok: false };

  if (profil?.avatar_path) {
    await supabase.storage.from(BUCKET_AVATARS).remove([profil.avatar_path]);
  }

  revalidatePath("/", "layout");
  return { ok: true };
}