"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EtatNouveauMdp = {
  erreurs?: { motDePasse?: string; confirmation?: string; general?: string };
};

export async function changerMotDePasse(
  _etatPrecedent: EtatNouveauMdp,
  formData: FormData
): Promise<EtatNouveauMdp> {
  const motDePasse = String(formData.get("motDePasse") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");

  // 1. Vérifications
  if (motDePasse.length < 8) {
    return { erreurs: { motDePasse: `8 caractères minimum (il en manque ${8 - motDePasse.length}).` } };
  }
  if (confirmation !== motDePasse) {
    return { erreurs: { confirmation: "Les deux mots de passe sont différents." } };
  }

  // 2. Changement, avec la session ouverte par le lien de l'e-mail
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: motDePasse });

  if (error) {
    if (error.code === "same_password") {
      return { erreurs: { motDePasse: "Choisis un mot de passe différent de l'ancien." } };
    }
    if (error.code === "weak_password") {
      return { erreurs: { motDePasse: "Ce mot de passe est trop faible." } };
    }
    if (error.status === 429) {
      return { erreurs: { general: "Trop de tentatives. Réessaie dans quelques minutes." } };
    }
    return {
      erreurs: {
        general: "Le changement n'a pas marché. Si ton lien est trop ancien, redemande-en un depuis « Mot de passe oublié ».",
      },
    };
  }

  // 3. Sécurité : déconnecter tous les autres appareils
  await supabase.auth.signOut({ scope: "others" });

  redirect("/");
}