"use server";

import { createClient } from "@/lib/supabase/server";

export type EtatOubli = { erreur?: string; email?: string; envoye?: boolean };

export async function demanderLien(
  _etatPrecedent: EtatOubli,
  formData: FormData
): Promise<EtatOubli> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { erreur: "Cette adresse e-mail n'est pas valide.", email };
  }

  const supabase = await createClient();
  // Le lien de l'e-mail est construit par ton modèle « Reset password »
  // (/auth/confirm?…&type=recovery&next=/nouveau-mot-de-passe)
  const { error } = await supabase.auth.resetPasswordForEmail(email);

  if (error) {
    if (error.status === 429) {
      return { erreur: "Trop de demandes. Patiente une minute avant de réessayer.", email };
    }
    return { erreur: "L'envoi n'a pas marché. Réessaie dans un instant.", email };
  }

  // Même réponse que le compte existe ou non (anti-énumération)
  return { envoye: true, email };
}