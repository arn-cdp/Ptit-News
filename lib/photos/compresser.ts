// Compression des photos dans le navigateur, avant l'envoi (issue #44).
// Le canvas ne garde que les pixels : les métadonnées (position GPS, appareil…) disparaissent.

export const COTE_MAX = 3200; // pixels, sur le grand côté : qualité impression (gazette, choix C12)
export const COTE_MINI = 1280; // miniature affichée sur le mur, plus légère à charger
const QUALITE = 0.85;

export class ErreurPhoto extends Error { }

// Charge l'image en respectant le sens de la photo (orientation EXIF)
async function charger(fichier: Blob): Promise<{ source: CanvasImageSource; largeur: number; hauteur: number; liberer: () => void }> {
  // 1. Méthode rapide
  try {
    const bitmap = await createImageBitmap(fichier, { imageOrientation: "from-image" });
    return { source: bitmap, largeur: bitmap.width, hauteur: bitmap.height, liberer: () => bitmap.close() };
  } catch {
    // 2. Repli : certains navigateurs lisent mieux via une balise <img>
    const url = URL.createObjectURL(fichier);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return {
        source: image,
        largeur: image.naturalWidth,
        hauteur: image.naturalHeight,
        liberer: () => URL.revokeObjectURL(url),
      };
    } catch {
      URL.revokeObjectURL(url);
      throw new ErreurPhoto(
        "Ce format de photo n’est pas lu par ce navigateur (par exemple HEIC sur ordinateur). Choisis une photo JPG ou PNG."
      );
    }
  }
}

// Réduit à coteMax pixels maximum sur le grand côté et exporte en JPEG (qualité 0,85)
export async function compresserPhoto(fichier: File | Blob, coteMax = COTE_MAX): Promise<Blob> {
  const nom = fichier instanceof File ? fichier.name : "";
  if (!fichier.type.startsWith("image/") && !/\.(heic|heif)$/i.test(nom)) {
    throw new ErreurPhoto("Ce fichier n’est pas une image. Choisis une photo.");
  }

  const { source, largeur, hauteur, liberer } = await charger(fichier);
  try {
    const echelle = Math.min(1, coteMax / Math.max(largeur, hauteur));
    const l = Math.round(largeur * echelle);
    const h = Math.round(hauteur * echelle);

    const canvas = document.createElement("canvas");
    canvas.width = l;
    canvas.height = h;
    const contexte = canvas.getContext("2d");
    if (!contexte) throw new ErreurPhoto("Ton navigateur ne peut pas préparer la photo.");

    // Fond blanc : une image PNG transparente ne devient pas noire en JPEG
    contexte.fillStyle = "#FFFFFF";
    contexte.fillRect(0, 0, l, h);
    contexte.drawImage(source, 0, 0, l, h);

    return await new Promise<Blob>((resoudre, rejeter) =>
      canvas.toBlob(
        (blob) => (blob ? resoudre(blob) : rejeter(new ErreurPhoto("La photo n’a pas pu être préparée."))),
        "image/jpeg",
        QUALITE
      )
    );
  } finally {
    liberer();
  }
}
