import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export const COOKIE_FAMILLE = "famille_active";

export type FamilleMembre = { id: string; nom: string; role: string };

// Les familles de la personne connectée, et celle à afficher.
// cache() : une seule lecture par requête, même si plusieurs composants l'appellent.
export const lireFamilleActive = cache(async () => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return { familles: [] as FamilleMembre[], active: null };

  // Adhésions + nom de chaque famille, dans l'ordre d'arrivée
  const { data } = await supabase
    .from("family_members")
    .select("role, families(id, name)")
    .eq("user_id", uid)
    .order("joined_at");

  const familles: FamilleMembre[] = (data ?? []).flatMap((ligne) =>
    ligne.families ? [{ id: ligne.families.id, nom: ligne.families.name, role: ligne.role }] : []
  );

  // Le cookie n'est qu'une préférence : on vérifie qu'il désigne bien
  // une famille de la personne, sinon on prend la première.
  const choix = (await cookies()).get(COOKIE_FAMILLE)?.value;
  const active = familles.find((f) => f.id === choix) ?? familles[0] ?? null;

  return { familles, active };
});

// À appeler depuis une Server Action (seul endroit où l'on peut écrire un cookie)
export async function memoriserFamilleActive(idFamille: string) {
  (await cookies()).set(COOKIE_FAMILLE, idFamille, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365, // 1 an
    path: "/",
  });
}