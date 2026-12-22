import { fal } from "@fal-ai/client";
import sharp from "sharp";

// Étape 3 (L4-08), seconde moitié : le sujet détouré d'1 ou 2 photos, pour l'effet
// magazine où le sujet passe devant le titre (choix C7). BiRefNet sur fal.ai.
// La photo part dans la requête elle-même, sans passer par le stockage public de fal.ai,
// et le résultat revient dans la réponse (sync_mode) sans rester dans l'historique.
// Un détourage raté n'est jamais bloquant : on s'en passe.

const MODELE = "fal-ai/birefnet/v2";
const COTE = 2048;

export type Detourage = { octets: Uint8Array; largeur: number; hauteur: number };
// garder : 1 pour les pixels des morceaux principaux du sujet (les miettes isolées sont retirées)
export type AvisMasque = { bon: boolean; raison: string; couverture: number; garder: Uint8Array };

// Juge un masque (une valeur de 0 à 255 par pixel) : sujet absent, presque toute l'image
// gardée, sujet en miettes, trou au milieu du sujet ou bords flous. Fonction pure, testée.
export function analyserMasque(alpha: Uint8Array, largeur: number, hauteur: number): AvisMasque {
  const n = largeur * hauteur;
  const plein = new Uint8Array(n);
  let sujet = 0, flou = 0;
  for (let i = 0; i < n; i++) {
    if (alpha[i] >= 128) { plein[i] = 1; sujet++; }
    if (alpha[i] > 25 && alpha[i] < 230) flou++;
  }
  const couverture = sujet / n;
  const garder = new Uint8Array(n);
  const avis = (bon: boolean, raison: string): AvisMasque => ({ bon, raison, couverture, garder });
  if (couverture < 0.03) return avis(false, "sujet absent ou minuscule");
  if (couverture > 0.85) return avis(false, "presque toute l’image est gardée");
  if (flou / Math.max(1, sujet) > 0.35) return avis(false, "bords trop flous");

  // Morceaux du sujet : le plus grand doit porter l'essentiel
  const voisins = (i: number) => {
    const x = i % largeur, y = (i - x) / largeur, v: number[] = [];
    if (x > 0) v.push(i - 1);
    if (x < largeur - 1) v.push(i + 1);
    if (y > 0) v.push(i - largeur);
    if (y < hauteur - 1) v.push(i + largeur);
    return v;
  };
  const morceau = new Int32Array(n).fill(-1);
  const tailles: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!plein[i] || morceau[i] >= 0) continue;
    const numero = tailles.length;
    let taille = 0;
    const pile = [i];
    morceau[i] = numero;
    while (pile.length) {
      const j = pile.pop()!;
      taille++;
      for (const k of voisins(j)) if (plein[k] && morceau[k] < 0) { morceau[k] = numero; pile.push(k); }
    }
    tailles.push(taille);
  }
  const plusGrand = Math.max(...tailles);
  if (plusGrand / sujet < 0.75) return avis(false, "sujet en plusieurs morceaux");
  // On garde les morceaux d'au moins 15 % du plus grand, élargis d'un pixel pour ne pas rogner les bords
  for (let i = 0; i < n; i++) {
    if (morceau[i] >= 0 && tailles[morceau[i]] >= plusGrand * 0.15) {
      garder[i] = 1;
      for (const k of voisins(i)) garder[k] = 1;
    }
  }

  // Trous : le fond qui ne touche pas le bord de l'image est enfermé dans le sujet
  const dehors = new Uint8Array(n);
  const pile: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = i % largeur, y = (i - x) / largeur;
    if (!plein[i] && (x === 0 || y === 0 || x === largeur - 1 || y === hauteur - 1)) { dehors[i] = 1; pile.push(i); }
  }
  while (pile.length) {
    const j = pile.pop()!;
    for (const k of voisins(j)) if (!plein[k] && !dehors[k]) { dehors[k] = 1; pile.push(k); }
  }
  let enferme = 0;
  for (let i = 0; i < n; i++) if (!plein[i] && !dehors[i]) enferme++;
  if (enferme / sujet > 0.15) return avis(false, "trou au milieu du sujet");
  return avis(true, "détourage net");
}

// Détoure une photo. Renvoie null si le résultat n'est pas assez bon ou si fal.ai échoue.
export async function detourer(id: string, octets: Uint8Array): Promise<{ detourage: Detourage | null; avis: string }> {
  const debut = Date.now();
  try {
    const photo = await sharp(octets).rotate().resize(COTE, COTE, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
    const resultat = await fal.subscribe(MODELE, {
      input: {
        image_url: `data:image/jpeg;base64,${photo.toString("base64")}`,
        model: "General Use (Heavy)",
        operating_resolution: "2048x2048",
        refine_foreground: true,
        output_format: "png",
        sync_mode: true,
      },
    });
    const image = (resultat.data as { image?: { url: string } }).image;
    if (!image?.url) throw new Error("aucune image");
    const png = await lireImage(image.url);

    // Le masque, réduit à 160 px de large pour l'analyse
    const { data, info } = await sharp(png).extractChannel("alpha").resize(160, null, { fit: "inside" }).raw().toBuffer({ resolveWithObject: true });
    const avis = analyserMasque(new Uint8Array(data), info.width, info.height);
    const meta = await sharp(png).metadata();
    console.log(`[gazette/detourage] ${id} ${Date.now() - debut} ms, ${avis.raison}, couverture ${Math.round(avis.couverture * 100)} %`);
    if (!avis.bon) return { detourage: null, avis: avis.raison };
    const propre = await retirerMiettes(png, avis.garder, info.width, info.height);
    return { detourage: { octets: propre, largeur: meta.width ?? 0, hauteur: meta.height ?? 0 }, avis: avis.raison };
  } catch {
    console.log(`[gazette/detourage] ${id} en échec après ${Date.now() - debut} ms`);
    return { detourage: null, avis: "le détourage a échoué" };
  }
}

// Efface les miettes : le masque « garder », agrandi à la taille réelle, multiplie la transparence
async function retirerMiettes(png: Buffer, garder: Uint8Array, l: number, h: number) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const grand = await sharp(Buffer.from(garder.map((v) => v * 255)), { raw: { width: l, height: h, channels: 1 } })
    .resize(info.width, info.height, { kernel: "linear" }).extractChannel(0).raw().toBuffer();
  for (let i = 0; i < info.width * info.height; i++) data[i * 4 + 3] = Math.round((data[i * 4 + 3] * grand[i]) / 255);
  return new Uint8Array(await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer());
}

// L'image revient en data URI (sync_mode) ; une adresse ordinaire reste acceptée
async function lireImage(url: string) {
  if (url.startsWith("data:")) return Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error("téléchargement impossible");
  return Buffer.from(await reponse.arrayBuffer());
}
