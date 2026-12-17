"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EtatConnexion = {
  erreurs?: { email?: string; motDePasse?: string; general?: string };
  email?: string;
  nonConfirme?: boolean;
};

export async function seConnecter(
  _etatPrecedent: EtatConnexion,
  formData: FormData
): Promise<EtatConnexion> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const motDePasse = String(formData.get("motDePasse") ?? "");

  // 1. Champs vides
  const erreurs: NonNullable<EtatConnexion["erreurs"]> = {};
  if (!email) erreurs.email = "Indique ton adresse e-mail.";
  if (!motDePasse) erreurs.motDePasse = "Indique ton mot de passe.";
  if (Object.keys(erreurs).length > 0) return { erreurs, email };

  // 2. Vérification par Supabase (ouvre la session si c'est bon)
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: motDePasse });

  if (error) {
    // Bon mot de passe, mais adresse pas encore confirmée
    if (error.code === "email_not_confirmed") {
      const cookieStore = await cookies();
      cookieStore.set("inscription_email", email, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60,
        path: "/",
      });
      return { nonConfirme: true, email };
    }
    // Trop d'essais (protection contre la force brute)
    if (error.status === 429) {
      return { erreurs: { general: "Trop de tentatives. Réessaie dans quelques minutes." }, email };
    }
    // Même message que l'adresse existe ou non (anti-énumération)
    if (error.code === "invalid_credentials") {
      return { erreurs: { motDePasse: "E-mail ou mot de passe incorrect." }, email };
    }
    return { erreurs: { general: "La connexion n'a pas marché. Réessaie dans un instant." }, email };
  }

  // 3. Connecté : le proxy enverra vers le mur ou vers /bienvenue
  redirect("/");
}