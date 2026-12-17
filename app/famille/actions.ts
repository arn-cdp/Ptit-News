"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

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