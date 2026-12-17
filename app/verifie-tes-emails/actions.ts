"use server";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function renvoyerEmail(): Promise<{ ok: boolean; message: string }> {
  const email = (await cookies()).get("inscription_email")?.value;
  if (!email) {
    return { ok: false, message: "Recommence l'inscription pour recevoir un nouvel e-mail." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email });

  if (error) {
    return {
      ok: false,
      message:
        error.status === 429
          ? "Patiente encore un peu avant de redemander."
          : "L'envoi n'a pas marché, réessaie.",
    };
  }
  return { ok: true, message: "C'est renvoyé ! Regarde ta boîte de réception." };
}