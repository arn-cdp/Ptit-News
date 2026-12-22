import { fal } from "@fal-ai/client";
import type { FormatDessin, Histoire } from "./histoire.ts";

// Étape 2 (L4-07) : les dessins originaux du numéro, par un modèle d'image open source
// hébergé par fal.ai (choix C4). Seule une description part vers fal.ai, jamais une
// photo ni un texte de la famille (choix C5). Clé : FAL_KEY, côté serveur.

export type Dessin = { id: string; octets: Uint8Array; largeur: number; hauteur: number };

export function modeleDessin() {
  return process.env.GAZETTE_IA_DESSIN || "fal-ai/flux-2/klein/4b";
}

// Modèle retenu après comparaison avec Qwen-Image (pause 4) : FLUX.2 klein, plus fidèle
// aux descriptions, sans texte parasite, et il respecte les formats portrait et paysage.
// Prix en dollars par mégapixel, d'après la page du modèle sur fal.ai
const PRIX_MP: Record<string, number> = { "fal-ai/flux-2/klein/4b": 0.005 };

// Tailles choisies pour l'impression : un dessin pleine page (216 × 303 mm) à 2048 px
// de haut donne environ 170 points par pouce, suffisant pour une gouache sans détails fins.
const TAILLES: Record<FormatDessin, { width: number; height: number }> = {
  portrait: { width: 1536, height: 2048 },
  paysage: { width: 2048, height: 1536 },
  carre: { width: 1792, height: 1792 },
};

// Le dessin doit pouvoir aller jusqu'au bord de la page : pas de cadre ni de marge peinte
const INTERDITS =
  "Full-bleed artwork: the painting fills the entire canvas edge to edge, no border, no frame, no white margin, no paper edge. No text, no letters, no numbers, no words, no logos, no signature, no watermark. No recognizable human face, no portrait of a real person.";

// La description envoyée : le style commun d'abord (choix C6), puis le dessin, puis les interdits
export function descriptionComplete(style: string, description: string) {
  return `${style.trim().replace(/\.?$/, ".")} ${description.trim().replace(/\.?$/, ".")} ${INTERDITS}`;
}

function entree(prompt: string, format: FormatDessin, graine: number) {
  return { prompt, image_size: TAILLES[format], num_images: 1, output_format: "png", seed: graine, enable_safety_checker: true };
}

// Un dessin. L'image est téléchargée tout de suite : l'adresse de fal.ai est publique
// et temporaire, on la copie dans notre stockage privé.
export async function dessiner(options: {
  id: string;
  style: string;
  description: string;
  format: FormatDessin;
  graine?: number;
  modele?: string;
}): Promise<{ dessin: Dessin; cout: number }> {
  const modele = options.modele ?? modeleDessin();
  const debut = Date.now();
  const prompt = descriptionComplete(options.style, options.description);
  const resultat = await fal.subscribe(modele, { input: entree(prompt, options.format, options.graine ?? 7) });
  const image = (resultat.data as { images?: { url: string; width?: number; height?: number }[] }).images?.[0];
  if (!image?.url) throw new Error("Le modèle d’image n’a renvoyé aucun dessin.");
  const reponse = await fetch(image.url);
  if (!reponse.ok) throw new Error("Le dessin n’a pas pu être téléchargé.");
  const octets = new Uint8Array(await reponse.arrayBuffer());
  const largeur = image.width ?? TAILLES[options.format].width;
  const hauteur = image.height ?? TAILLES[options.format].height;
  const cout = ((largeur * hauteur) / 1e6) * (PRIX_MP[modele] ?? 0.005);
  console.log(`[gazette/dessins] ${options.id} ${modele} ${Date.now() - debut} ms, ${largeur}×${hauteur}, ≈ ${cout.toFixed(3)} $`);
  return { dessin: { id: options.id, octets, largeur, hauteur }, cout };
}

// Tous les dessins du numéro, en parallèle. Un dessin raté est simplement absent :
// l'IA composera sans lui (choix C17).
export async function dessinerNumero(histoire: Histoire, modele?: string) {
  const resultats = await Promise.allSettled(
    histoire.dessins.map((d, i) =>
      dessiner({ id: d.id, style: histoire.style_dessins, description: d.description, format: d.format, graine: 11 + i, modele })
    )
  );
  const dessins: Dessin[] = [];
  const echecs: string[] = [];
  let cout = 0;
  resultats.forEach((r, i) => {
    if (r.status === "fulfilled") {
      dessins.push(r.value.dessin);
      cout += r.value.cout;
    } else {
      echecs.push(histoire.dessins[i].id);
      console.log(`[gazette/dessins] ${histoire.dessins[i].id} en échec`);
    }
  });
  return { dessins, echecs, cout };
}
