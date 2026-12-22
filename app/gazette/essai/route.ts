import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@/lib/supabase/server";
import { avecDocument, HOTE, imagesDe, pdfDe, type FournirRessource } from "@/lib/gazette/moteur";

// Preuve du moteur PDF sur Vercel (L4-03) : rend le numéro d'exemple
// (docs/ref_gazette, photos fictives). Réservé aux personnes connectées.
//   /gazette/essai          → le PDF
//   /gazette/essai?page=2   → l'image de la page 2
export const maxDuration = 60;

const DOSSIER = path.join(process.cwd(), "docs", "ref_gazette");

// Les photos du dossier d'exemple, servies par le moteur
const fournir: FournirRessource = async (genre, id) => {
  if (genre !== "photo" || !/^[a-z0-9-]+$/.test(id)) return null;
  for (const [extension, type] of [["jpg", "image/jpeg"], ["png", "image/png"]] as const) {
    try {
      return { octets: await readFile(path.join(DOSSIER, "photos", `${id}.${extension}`)), type };
    } catch {}
  }
  return null;
};

// Adapte le HTML d'exemple au moteur : polices du moteur, photos servies par gazette.local
async function documentExemple() {
  const html = await readFile(path.join(DOSSIER, "numero-exemple.html"), "utf-8");
  const css = (html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? "")
    .replace(/@font-face\{[^}]*\}/g, "")
    .replace(/@page\{[^}]*\}/g, "")
    .replace(/font-family:Fr\b/g, 'font-family:"Fraunces"')
    .replace(/font-family:Dm\b/g, 'font-family:"DM Sans"')
    .replace(/font-family:Main\b/g, 'font-family:"Caveat"');
  const corps = html
    .slice(html.indexOf("<section"), html.lastIndexOf("</section>") + "</section>".length)
    .replace(/<section class="p/g, '<section class="page p')
    .replace(/src="photos\/([a-z0-9-]+)\.(?:jpg|png)"/g, `src="${HOTE}/photo/$1"`);
  return { css, corps, format: { largeur: 210, hauteur: 297 } };
}

export async function GET(requete: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return new Response("Connecte-toi d’abord.", { status: 401 });

  const numeroPage = Number(new URL(requete.url).searchParams.get("page"));
  const debut = Date.now();

  const resultat = await avecDocument(await documentExemple(), fournir, async (page, bloquees) => {
    if (numeroPage >= 1) {
      const images = await imagesDe(page);
      return { octets: images[numeroPage - 1] ?? null, type: "image/jpeg", bloquees };
    }
    return { octets: await pdfDe(page), type: "application/pdf", bloquees };
  });

  // Journal : durée et adresses bloquées seulement, jamais de contenu
  console.log(`[gazette/essai] ${Date.now() - debut} ms, ${resultat.bloquees.length} adresse(s) bloquée(s)`);
  if (!resultat.octets) return new Response("Cette page n’existe pas.", { status: 404 });

  return new Response(Buffer.from(resultat.octets), {
    headers: {
      "Content-Type": resultat.type,
      "Content-Disposition": `inline; filename="essai-gazette.${resultat.type === "application/pdf" ? "pdf" : "jpg"}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
