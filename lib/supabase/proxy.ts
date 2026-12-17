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

// Invitation : nom et durée du cookie qui garde le code (24 h)
const COOKIE_INVITATION = "invitation";
const DUREE_INVITATION = 60 * 60 * 24;
const FORMAT_CODE = /^[A-Z0-9]{6}$/;

// Vrai si l'adresse est l'une des pages de la liste, ou une sous-page
function correspond(chemin: string, liste: string[]) {
  return liste.some((page) => chemin === page || chemin.startsWith(page + "/"));
}

// Invitation : extrait un code valide d'une adresse /rejoindre/ABC-123
function codeDepuisChemin(chemin: string) {
  const morceaux = chemin.match(/^\/rejoindre\/([^/]+)$/);
  if (!morceaux) return null;
  const code = morceaux[1].toUpperCase().replace(/[^A-Z0-9]/g, "");
  return FORMAT_CODE.test(code) ? code : null;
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
  const userId = data?.claims?.sub;

  const chemin = request.nextUrl.pathname;
  const codeLien = codeDepuisChemin(chemin); // Invitation : code dans l'adresse
  const codeCookie = request.cookies.get(COOKIE_INVITATION)?.value; // Invitation : code en attente

  // 1. Pages techniques : on laisse toujours passer
  if (correspond(chemin, PAGES_TECHNIQUES)) {
    return response;
  }

  // 2. Personne non connectée
  if (!userId) {
    // Invitation : on garde le code et on envoie vers l'inscription
    if (codeLien) {
      const redirection = rediriger(request, response, "/inscription");
      redirection.cookies.set(COOKIE_INVITATION, codeLien, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: DUREE_INVITATION,
        path: "/",
      });
      return redirection;
    }
    if (correspond(chemin, PAGES_PUBLIQUES)) return response;
    return rediriger(request, response, "/connexion");
  }

  // Invitation : personne connectée avec un code en attente
  if (codeCookie) {
    if (codeLien) {
      // Arrivée sur une page d'invitation : le cookie a servi, on l'efface
      response.cookies.delete(COOKIE_INVITATION);
    } else if (FORMAT_CODE.test(codeCookie)) {
      // Ailleurs : on l'envoie d'abord vers son invitation
      const redirection = rediriger(request, response, `/rejoindre/${codeCookie}`);
      redirection.cookies.delete(COOKIE_INVITATION);
      return redirection;
    } else {
      response.cookies.delete(COOKIE_INVITATION); // cookie abîmé : on le jette
    }
  }

  // 3. Personne connectée qui ouvre une page de connexion ou d'inscription
  if (correspond(chemin, PAGES_PUBLIQUES)) {
    return rediriger(request, response, "/");
  }

  // 4. Pages d'accueil : un compte suffit (/rejoindre/CODE en fait partie)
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