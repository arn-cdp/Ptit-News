import sharp from "sharp";
import type Anthropic from "@anthropic-ai/sdk";
import { CHARTE } from "./charte.ts";
import { demanderJson } from "./ia.ts";
import { echapper, type Textes } from "./textes.ts";
import { reparerHistoire, SCHEMA_HISTOIRE, PAGES_MAX, PAGES_MIN, DESSINS_MAX, DETOURAGES_MAX } from "./histoire.ts";

// Étape 1 (L4-06) : Claude lit toutes les légendes et regarde toutes les photos,
// puis propose le fil du mois, la direction artistique et le plan des pages.

export type PhotoEntree = { id: string; octets: Uint8Array };

const NOMS_MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

// Photo réduite à 1024 px sur le grand côté, en JPEG, pour l'envoyer à Claude
export async function reduire(octets: Uint8Array, cote = 1024) {
  return sharp(octets).rotate().resize(cote, cote, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
}

const CONSIGNE = (mois: string, numero: number, nbPhotos: number) => {
  const [annee, m] = mois.split("-").map(Number);
  return `ÉTAPE 1 : L’HISTOIRE ET LA DIRECTION ARTISTIQUE

Voici les ${nbPhotos} photos publiées par la famille en ${NOMS_MOIS[m - 1]} ${annee}, dans l’ordre des dates.
Ce sera le numéro ${numero} de leur gazette. Chaque photo a un identifiant (p1, p2…), le prénom
de la personne qui l’a publiée, la date de publication et sa légende, entre balises <legende>.

1. Cherche le fil du mois : une histoire qui relie vraiment les photos (un voyage, une fête,
   un projet…). Si elle tient, histoire_trouvee = true : elle guide l’ordre, les titres et les
   dessins. Sinon, histoire_trouvee = false : les photos resteront dans l’ordre des dates, et le
   thème, les dessins et l’ambiance viennent du mois (saison, fêtes) et de ce qu’on voit sur
   les photos (lieux, couleurs, activités). Ne force jamais une histoire.
2. Écris titre_une (court, fort) et sous_titre. N’invente rien.
3. Décide la direction artistique : ambiance, et style_dessins, un seul style pour 1 à
   ${DESSINS_MAX} dessins originaux qui servent le fil. Chaque description de dessin est en anglais,
   précise et autonome (elle sera envoyée seule à un modèle d’image) : pas de visage
   reconnaissable, pas de texte, pas de personne de la famille.
4. Choisis photo_une, la plus forte, et 0 à ${DETOURAGES_MAX} photos_a_detourer : seulement si un sujet
   net se détache bien du fond (la une en profite pour passer devant le titre).
5. Pour chaque photo, donne le centre du sujet (x, y de 0 à 1), pour ne jamais le couper.
6. Fais le plan : ${PAGES_MIN} à ${PAGES_MAX} pages, un multiple de 4. Page 1 = la une avec photo_une.
   Chaque photo du mois apparaît exactement une fois. Pour chaque page : son rôle, ses photos,
   ses dessins, et son intention (l’idée forte de la page, en une ou deux phrases).
7. legendes_omises : les légendes que tu choisis de ne pas imprimer (rarement : une légende
   qui ferait doublon). Toutes les autres seront imprimées mot pour mot par le code.`;
};

export async function composerHistoire(entree: {
  mois: string; // AAAA-MM
  numero: number;
  photos: PhotoEntree[]; // de la plus ancienne à la plus récente
  textes: Textes;
}) {
  const contenu: Anthropic.ContentBlockParam[] = [
    { type: "text", text: CONSIGNE(entree.mois, entree.numero, entree.photos.length) },
  ];
  for (const photo of entree.photos) {
    const t = entree.textes[photo.id];
    contenu.push({
      type: "text",
      text: `${photo.id} · publiée par ${echapper(t.prenom)} le ${echapper(t.date)}\n<legende>${echapper(t.legende)}</legende>`,
    });
    contenu.push({
      type: "image",
      source: { type: "base64", media_type: "image/jpeg", data: (await reduire(photo.octets)).toString("base64") },
    });
  }

  const { resultat, usage } = await demanderJson<unknown>({
    etape: "histoire",
    system: CHARTE,
    contenu,
    schema: SCHEMA_HISTOIRE,
    maxTokens: 32000,
    effort: "high",
  });
  const { histoire, corrections } = reparerHistoire(resultat, entree.photos.map((p) => p.id));
  return { histoire, corrections, usage };
}
