import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Reçoit le clic sur un lien d'e-mail : /auth/confirm?token_hash=...&type=...&next=...
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  // Sécurité anti-redirection ouverte : on n'accepte que des pages de notre site
  const nextParam = searchParams.get("next") ?? "/";
  const next =
    nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });

    if (!error) {
      // Code valide : la session est ouverte, on envoie vers la page prévue
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  // Code absent, faux, déjà utilisé ou expiré
  return NextResponse.redirect(new URL("/auth/erreur", origin));
}