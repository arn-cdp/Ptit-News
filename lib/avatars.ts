import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export const BUCKET_AVATARS = "avatars";

// Transforme une liste de chemins de photos en URL temporaires (1 heure).
// Une seule requête pour toute la liste.
export async function urlsAvatars(
  supabase: SupabaseClient<Database>,
  chemins: (string | null | undefined)[]
) {
  const liste = chemins.filter((c): c is string => !!c);
  const urls = new Map<string, string>();
  if (liste.length === 0) return urls;

  const { data } = await supabase.storage.from(BUCKET_AVATARS).createSignedUrls(liste, 60 * 60);
  data?.forEach((d) => {
    if (d.path && d.signedUrl) urls.set(d.path, d.signedUrl);
  });
  return urls;
}