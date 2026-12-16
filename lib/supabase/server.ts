import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";

// Client Supabase pour le code qui tourne sur le serveur (pages, actions, routes)
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        // Lire les cookies envoyés par le navigateur
        getAll() {
          return cookieStore.getAll();
        },
        // Écrire les cookies (session ouverte ou rafraîchie)
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Une page simple ne peut pas écrire de cookie : sans gravité,
            // le proxy s'occupe de rafraîchir la session.
          }
        },
      },
    }
  );
}