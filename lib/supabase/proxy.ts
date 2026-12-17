import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";

// Pages accessibles sans compte
const PAGES_PUBLIQUES = [
  "/connexion",
  "/inscription",
  "/verifie-tes-emails",
  "/mot-de-passe-oublie",
];

// Pages techniques : toujours ouvertes (liens des e-mails)
const PAGES_TECHNIQUES = ["/auth"];

// Pages qui demandent un compte, mais pas encore de famille
const PAGES_ACCUEIL = [
  "/bienvenue",
  "/rejoindre",
  "/creer-famille",
  "/nouveau-mot-de-passe",
  "/profil",
];

// Vrai si l'adresse est l'une des pages de la liste, ou une sous-page
function correspond(chemin: string, liste: string[]) {
  return liste.some((page) => chemin === page || chemin.startsWith(page + "/"));
}

// Redirige en conservant les cookies de session éventuellement rafraîchis
function rediriger(request: NextRequest, response: NextResponse, chemin: string) {
  const url = request.nextUrl.clone();
  url.pathname = chemin;
  url.search = "";
  const redirection = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirection.cookies.set(cookie));
  return redirection;
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Ne rien ajouter entre la création du client et cette ligne :
  // elle vérifie le jeton et le renouvelle s'il a expiré.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub; // identifiant de la personne connectée, ou undefined

  const chemin = request.nextUrl.pathname;

  // 1. Pages techniques : on laisse toujours passer
  if (correspond(chemin, PAGES_TECHNIQUES)) {
    return response;
  }

  // 2. Personne non connectée
  if (!userId) {
    if (correspond(chemin, PAGES_PUBLIQUES)) return response;
    return rediriger(request, response, "/connexion");
  }

  // 3. Personne connectée qui ouvre une page de connexion ou d'inscription
  if (correspond(chemin, PAGES_PUBLIQUES)) {
    return rediriger(request, response, "/");
  }

  // 4. Pages d'accueil : un compte suffit
  if (correspond(chemin, PAGES_ACCUEIL)) {
    return response;
  }

  // 5. Pages de l'appli : il faut aussi une famille
  const { count } = await supabase
    .from("family_members")
    .select("family_id", { count: "exact", head: true })
    .eq("user_id", userId);

  if (!count) {
    return rediriger(request, response, "/bienvenue");
  }

  return response;
}