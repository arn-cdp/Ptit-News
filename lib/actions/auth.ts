"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Ferme la session sur cet appareil seulement
export async function seDeconnecter() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/connexion");
}