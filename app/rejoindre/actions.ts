"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { memoriserFamilleActive } from "@/lib/famille-active";

export type EtatRejoindre = {
  erreur?: string;
  code?: string;
  bloque?: boolean;   // trop d'essais : bouton désactivé
  complet?: boolean;  // déjà 2 familles : encadré explicatif
};

// Les codes d'erreur de join_family (issue 9)
const MESSAGES: Record<string, string> = {
  PN001: "Tu fais déjà partie de 2 familles, le maximum.",
  PN003: "Trop d'essais. Pour ta sécurité, réessaie dans 15 minutes.",
  PN004: "Tu fais déjà partie de cette famille.",
};

export async function rejoindreFamille(
  _etatPrecedent: EtatRejoindre,
  formData: FormData
): Promise<EtatRejoindre> {
  const saisi = String(formData.get("code") ?? "");
  // Même normalisation que la fonction SQL : majuscules, lettres et chiffres
  const code = saisi.toUpperCase().replace(/[^A-Z0-9]/g, "");

  // Longueur vérifiée avant d'appeler la base (ne compte pas comme un essai)
  if (code.length !== 6) {
    return { erreur: "Le code fait 6 caractères, par exemple MRT-4K2.", code: saisi };
  }

  const supabase = await createClient();
  const { data: idFamille, error } = await supabase.rpc("join_family", { p_code: code });

  if (error) {
    return {
      erreur: MESSAGES[error.code] ?? "Ça n'a pas marché. Réessaie dans un instant.",
      code: saisi,
      bloque: error.code === "PN003",
      complet: error.code === "PN001",
    };
  }

  // Code faux : la fonction renvoie null (et note l'essai raté)
  if (!idFamille) {
    return {
      erreur: "Ce code ne correspond à aucune famille. Vérifie-le avec la personne qui te l'a envoyé.",
      code: saisi,
    };
  }
    // La famille rejointe devient celle affichée
    await memoriserFamilleActive(idFamille);
  redirect("/");
}