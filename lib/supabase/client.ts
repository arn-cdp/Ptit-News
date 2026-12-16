import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";

// Client Supabase pour le code qui tourne dans le navigateur
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );
}