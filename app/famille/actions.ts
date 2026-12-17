"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function regenererCode(idFamille: string): Promise<{ ok: boolean; message: string }> {
  const supabase = await createClient();
  // Ta fonction du L1 vérifie elle-même que la personne est gestionnaire
  const { error } = await supabase.rpc("regenerate_invite_code", { p_family_id: idFamille });

  if (error) {
    return {
      ok: false,
      message:
        error.code === "42501"
          ? "Seuls les gestionnaires peuvent changer le code."
          : "Le changement n'a pas marché. Réessaie dans un instant.",
    };
  }

  // Réaffiche la page avec le nouveau code
  revalidatePath("/famille");
  return { ok: true, message: "Nouveau code créé. L'ancien et les liens déjà envoyés ne marchent plus." };
}

export type Resultat = { ok: boolean; message?: string };

// Les codes d'erreur de tes fonctions SQL (issue 15)
const MESSAGES: Record<string, string> = {
  "42501": "Seuls les gestionnaires peuvent faire ça.",
  PN006: "La famille a déjà 2 gestionnaires.",
  PN007: "La famille doit garder au moins un gestionnaire.",
  PN008: "Retire-lui d'abord le rôle de gestionnaire.",
  PN009: "Cette personne ne fait plus partie de la famille.",
  PN010: "Pour toi-même, utilise « Quitter la famille ».",
  PN011: "Tu es le dernier membre : tu ne peux pas quitter la famille.",
};

function messageErreur(code: string | undefined) {
  return (code && MESSAGES[code]) || "Ça n'a pas marché. Réessaie dans un instant.";
}

// Nommer ou retirer un gestionnaire
export async function changerRole(
  idFamille: string,
  idMembre: string,
  role: "admin" | "member"
): Promise<Resultat> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_member_role", {
    p_family_id: idFamille,
    p_user_id: idMembre,
    p_role: role,
  });
  if (error) return { ok: false, message: messageErreur(error.code) };
  revalidatePath("/famille");
  return { ok: true };
}

// Retirer un membre (gestionnaires)
export async function retirerMembre(idFamille: string, idMembre: string): Promise<Resultat> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", {
    p_family_id: idFamille,
    p_user_id: idMembre,
  });
  if (error) return { ok: false, message: messageErreur(error.code) };
  revalidatePath("/famille");
  return { ok: true };
}

// Quitter la famille (soi-même)
export async function quitterFamille(idFamille: string): Promise<Resultat> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_family", { p_family_id: idFamille });

  if (error) {
    // Même code PN007, mais un message adapté à la situation
    if (error.code === "PN007") {
      return { ok: false, message: "Nomme d'abord un autre gestionnaire avant de partir." };
    }
    return { ok: false, message: messageErreur(error.code) };
  }

  // La famille quittée ne doit plus être « la famille affichée »
  (await cookies()).delete("famille_active");
  redirect("/"); // le proxy enverra vers /bienvenue s'il ne reste aucune famille
}