"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EtatInscription = {
  erreurs?: {
    prenom?: string;
    email?: string;
    motDePasse?: string;
    general?: string;
  };
  valeurs?: { prenom: string; email: string };
};

export async function inscrire(
  _etatPrecedent: EtatInscription,
  formData: FormData
): Promise<EtatInscription> {
  // 1. Lire les champs envoyés par le formulaire
  const prenom = String(formData.get("prenom") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const motDePasse = String(formData.get("motDePasse") ?? "");
  const valeurs = { prenom, email }; // renvoyées pour ne pas tout retaper

  // 2. Vérifier côté serveur (on ne fait jamais confiance au navigateur)
  const erreurs: NonNullable<EtatInscription["erreurs"]> = {};
  if (!prenom) erreurs.prenom = "Indique ton prénom.";
  else if (prenom.length > 40) erreurs.prenom = "40 caractères maximum.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    erreurs.email = "Cette adresse e-mail n'est pas valide.";
  }
  if (motDePasse.length < 8) {
    erreurs.motDePasse = `8 caractères minimum (il en manque ${8 - motDePasse.length}).`;
  }
  if (Object.keys(erreurs).length > 0) return { erreurs, valeurs };

  // 3. Créer le compte. Le prénom part dans les métadonnées,
  //    que handle_new_user() recopie dans profiles.first_name.
  //    Invitation : le code en attente y est joint aussi, pour le retrouver
  //    si la confirmation se fait dans un autre navigateur.
  const cookieStore = await cookies();
  const invitation = cookieStore.get("invitation")?.value;
  const codeInvitation = invitation && /^[A-Z0-9]{6}$/.test(invitation) ? invitation : undefined;

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password: motDePasse,
    options: {
      data: { first_name: prenom, ...(codeInvitation && { invitation_code: codeInvitation }) },
    },
  });

  if (error) {
    if (error.status === 429) {
      return { erreurs: { general: "Trop de tentatives. Réessaie dans quelques minutes." }, valeurs };
    }
    if (error.code === "weak_password") {
      return { erreurs: { motDePasse: "Ce mot de passe est trop faible." }, valeurs };
    }
    return { erreurs: { general: "L'inscription n'a pas marché. Réessaie dans un instant." }, valeurs };
  }

  // 4. Garder l'adresse 1 heure pour l'écran suivant (jamais dans l'URL)
  //    On réutilise le cookieStore déclaré au bloc 3.
  cookieStore.set("inscription_email", email, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60,
    path: "/",
  });

  redirect("/verifie-tes-emails");
}