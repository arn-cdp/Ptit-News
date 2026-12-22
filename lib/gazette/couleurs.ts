import { Vibrant } from "node-vibrant/node";
import sharp from "sharp";

// Étape 3 (L4-08), première moitié : les couleurs du numéro, tirées des photos du mois
// (charte : 4 à 6 couleurs pour tout le numéro). Tout se calcule ici, sans appel payant.

export type Couleur = { hex: string; role: "fond" | "texte" | "accent"; poids: number };

type Rgb = [number, number, number];
const versHex = ([r, g, b]: Rgb) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

// Clarté perçue de 0 (noir) à 1 (blanc), pour séparer fonds, textes et accents
export function clarte([r, g, b]: Rgb) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}
const distance = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.2, a[2] - b[2]);

// Choisit 4 à 6 couleurs bien distinctes parmi les teintes trouvées : un fond clair,
// un texte foncé, et des accents. Fonction pure, testée sans image.
export function choisirPalette(candidats: { rgb: Rgb; poids: number }[]): Couleur[] {
  const tries = [...candidats].sort((a, b) => b.poids - a.poids);
  const pris: Couleur[] = [];
  const prendre = (c: { rgb: Rgb; poids: number } | undefined, role: Couleur["role"]) => {
    if (c) pris.push({ hex: versHex(c.rgb), role, poids: c.poids });
  };
  const loin = (rgb: Rgb) => pris.every((p) => distance(rgb, hexVersRgb(p.hex)) > 60);

  // Fond : la teinte claire la plus présente, adoucie vers le crème si elle est trop vive
  const clair = tries.find((c) => clarte(c.rgb) > 0.72);
  prendre(clair ? { ...clair, rgb: melanger(clair.rgb, [246, 240, 230], 0.55) } : { rgb: [246, 240, 230], poids: 0 }, "fond");
  // Texte : la teinte foncée la plus présente, assombrie pour un contraste fort
  const fonce = tries.find((c) => clarte(c.rgb) < 0.3);
  prendre(fonce ? { ...fonce, rgb: melanger(fonce.rgb, [24, 20, 18], 0.5) } : { rgb: [38, 32, 28], poids: 0 }, "texte");
  // Accents : les teintes les plus présentes et assez saturées, distinctes entre elles
  for (const c of tries) {
    if (pris.length >= 6) break;
    if (saturation(c.rgb) > 0.25 && clarte(c.rgb) > 0.12 && clarte(c.rgb) < 0.85 && loin(c.rgb)) prendre(c, "accent");
  }
  // Au moins 4 couleurs : on complète avec les teintes restantes, même peu saturées
  for (const c of tries) {
    if (pris.length >= 4) break;
    if (loin(c.rgb)) prendre(c, "accent");
  }
  return pris;
}

function hexVersRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function melanger(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function saturation([r, g, b]: Rgb) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

// Les teintes de quelques photos (la une compte double), réduites à 400 px pour aller vite
export async function paletteDuNumero(photos: Uint8Array[]) {
  const candidats: { rgb: Rgb; poids: number }[] = [];
  for (const [i, octets] of photos.entries()) {
    const petite = await sharp(octets).rotate().resize(400, 400, { fit: "inside" }).jpeg().toBuffer();
    const palette = await Vibrant.from(petite).getPalette();
    for (const nuance of Object.values(palette)) {
      if (nuance) candidats.push({ rgb: nuance.rgb as Rgb, poids: nuance.population * (i === 0 ? 2 : 1) });
    }
  }
  return choisirPalette(candidats);
}
