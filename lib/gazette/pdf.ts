import sharp from "sharp";
import { rendre, type FournirRessource, type Ressource } from "./moteur.ts";

// Les deux PDF d'un numéro validé (L4-12) :
// - imprimeur : 216 × 303 mm avec 3 mm de fond perdu, photos en qualité d'impression ;
// - écran : A4 (les 3 mm rognés), photos allégées, pour lire et partager sur un téléphone.
// Le stockage refuse un fichier de plus de 50 Mo : on vise moins, et on allège si besoin.

export const TAILLE_MAX = 48 * 1024 * 1024;
export const ROGNE_ECRAN = 3;

type Image = { id: string; octets: Uint8Array };
export type QualitePhotos = { une: number; autres: number; qualite: number };

// La une peut occuper toute la page (303 mm) : 3600 px ≈ 300 points par pouce.
// Les autres photos occupent au plus la moitié d'une page : 2600 px suffisent.
export const QUALITES_IMPRIMEUR: QualitePhotos[] = [
  { une: 3600, autres: 2600, qualite: 88 },
  { une: 3000, autres: 2000, qualite: 82 },
  { une: 2400, autres: 1600, qualite: 76 },
];
export const QUALITE_ECRAN: QualitePhotos = { une: 1600, autres: 1200, qualite: 75 };

async function preparer(images: Image[], une: string, q: QualitePhotos, png: boolean) {
  const sortie = new Map<string, Ressource>();
  await Promise.all(
    images.map(async (i) => {
      const cote = i.id === une ? q.une : q.autres;
      const base = sharp(i.octets).rotate().resize(cote, cote, { fit: "inside", withoutEnlargement: true });
      const octets = png
        ? await base.png({ compressionLevel: 9 }).toBuffer()
        : await base.jpeg({ quality: q.qualite, mozjpeg: true }).toBuffer();
      sortie.set(i.id, { octets, type: png ? "image/png" : "image/jpeg" });
    })
  );
  return sortie;
}

async function fournisseur(photos: Image[], detourees: Image[], une: string, q: QualitePhotos): Promise<FournirRessource> {
  const [p, d] = await Promise.all([preparer(photos, une, q, false), preparer(detourees, une, q, true)]);
  return async (genre, id) => (genre === "photo" ? p.get(id) : genre === "detoure" ? d.get(id) : undefined) ?? null;
}

// Fabrique les deux PDF à partir du document assemblé (pages finales, vrais textes)
export async function fabriquerPdf(options: {
  css: string;
  corps: string;
  photos: Image[];
  detourees: Image[];
  une: string;
}) {
  const { css, corps, photos, detourees, une } = options;
  let imprimeur: Uint8Array | null = null;
  for (const q of QUALITES_IMPRIMEUR) {
    const fournir = await fournisseur(photos, detourees, une, q);
    const r = await rendre({ css, corps }, fournir, { images: false });
    if (r.bloquees.length) throw new Error("ressource manquante");
    imprimeur = r.pdf;
    if (imprimeur.byteLength <= TAILLE_MAX) break;
  }
  if (!imprimeur || imprimeur.byteLength > TAILLE_MAX) throw new Error("fichier trop lourd");

  const fournirEcran = await fournisseur(photos, detourees, une, QUALITE_ECRAN);
  const ecran = await rendre({ css, corps, rogne: ROGNE_ECRAN }, fournirEcran, { images: false });
  if (ecran.bloquees.length) throw new Error("ressource manquante");
  return { imprimeur, ecran: ecran.pdf };
}

// Le format des pages d'un PDF, en mm, et leur nombre (pour vérifier le résultat)
export function pagesDuPdf(pdf: Uint8Array) {
  const texte = Buffer.from(pdf).toString("latin1");
  const boites = [...texte.matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
  const mm = (pt: number) => Math.round((pt * 25.4) / 72);
  return boites.map((b) => ({ largeur: mm(Number(b[3]) - Number(b[1])), hauteur: mm(Number(b[4]) - Number(b[2])) }));
}
