"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { memoriserFamilleActive } from "@/lib/famille-active";

export type EtatCreation = { erreur?: string; nom?: string };

// Les codes d'erreur de tes fonctions SQL (issue 9)
const MESSAGES: Record<string, string> = {
  PN001: "Tu fais déjà partie de 2 familles, le maximum.",
  PN002: "Tu as déjà créé une famille : une seule création par compte.",
  PN005: "Le nom doit faire entre 1 et 60 caractères.",
};

export async function creerFamille(
  _etatPrecedent: EtatCreation,
  formData: FormData
): Promise<EtatCreation> {
  const nom = String(formData.get("nom") ?? "").trim();

  // Vérification rapide côté serveur (la fonction SQL revérifie)
  if (nom.length < 1 || nom.length > 60) {
    return { erreur: MESSAGES.PN005, nom };
  }

  const supabase = await createClient();
  const { data: idFamille, error } = await supabase.rpc("create_family", { p_name: nom });

  if (error) {
    return {
      erreur: MESSAGES[error.code] ?? "La création n'a pas marché. Réessaie dans un instant.",
      nom,
    };
  }

  // La nouvelle famille devient celle affichée
  if (idFamille) await memoriserFamilleActive(idFamille);

  redirect("/");
}