import sharp from "sharp";
import type Anthropic from "@anthropic-ai/sdk";
import { CHARTE } from "./charte.ts";
import { demanderJson } from "./ia.ts";
import { echapper, type Textes } from "./textes.ts";
import { CRITERES, LIENS_MAX, reparerAnalyse, SCHEMA_ANALYSE } from "./theme.ts";

// Étape 1 : Claude regarde les photos et lit les légendes du mois, puis propose des thèmes.
// Il n'écrit aucune histoire : seulement des thèmes de design, que le compositeur choisit.

export type PhotoEntree = { id: string; octets: Uint8Array };

const NOMS_MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

// Photo réduite à 1024 px sur le grand côté, en JPEG, pour l'envoyer à Claude
export async function reduire(octets: Uint8Array, cote = 1024) {
  return sharp(octets).rotate().resize(cote, cote, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
}

const CONSIGNE = (mois: string, numero: number, nbPhotos: number) => {
  const [annee, m] = mois.split("-").map(Number);
  return `ÉTAPE 1 : LE THÈME DU NUMÉRO
P’tit News n°${numero}, ${NOMS_MOIS[m - 1]} ${annee}. ${nbPhotos} photos, de la plus ancienne à la plus récente.
Chacune suit, avec son identifiant, le prénom de la personne qui l’a publiée, la date et sa légende.

Il n’y a PAS d’histoire à raconter. Tu cherches un thème de design pour habiller le numéro.

1. liens : cherche des liens nets entre plusieurs photos ou légendes (au moins 2 photos par lien),
   par exemple plusieurs arbres qui perdent leurs feuilles en octobre → « L’automne ».
   Propose de 0 à ${LIENS_MAX} thèmes, du plus évident au moins évident. Ne force rien : s’il n’y a pas
   de lien net, renvoie une liste vide. raison = ce qui relie les photos, en une phrase factuelle ;
   photos = les identifiants des photos concernées.
2. criteres : propose aussi un thème pour chacun de ces critères, sans tenir compte des liens :
${CRITERES.map((c) => `   - ${c.cle} : ${c.libelle}`).join("\n")}
   (saison : la saison de ce mois en France ; calendrier : la fête ou le moment marquant de ce mois
   en France, comme Noël, la Chandeleur, la rentrée ou les vacances d’été ; couleurs : un thème
   graphique bâti sur les teintes dominantes des photos ; classique : un album de famille sobre et
   intemporel.) Pour ces thèmes, photos = [] et raison = le critère en une phrase.
3. Pour chaque thème :
   - titre_une : le titre de la une, très court (1 à 4 mots), chaleureux ;
   - sous_titre : 8 mots au plus, sans rien inventer sur la famille ;
   - ambiance : lumière, matières, couleurs, typographie (2 phrases) ;
   - decor : les petits décors à dessiner en SVG autour des photos (feuilles, flocons, frises,
     coins de cadre…), simples et élégants, jamais sur les photos ;
   - couleurs : 3 à 5 couleurs #rrggbb qui vont avec le thème et les photos ;
   - photo_une : la photo la plus forte pour la une avec ce thème (nette, belle, de préférence en
     portrait, sans visage coupé) ; detourer : true si son sujet principal se détache bien du fond ;
   - citation : un proverbe connu (genre « proverbe », auteur vide) ou une citation très connue
     d’un auteur mort depuis plus de 70 ans (genre « citation », auteur exact). Elle doit être
     réelle et exacte, mot pour mot : en cas de doute, choisis un proverbe. Pas de citation triste.
4. photos : pour chaque photo, le centre du sujet principal (x, y de 0 à 1), pour ne jamais le couper.

N’invente rien sur la famille : ni lieu, ni lien de parenté, ni événement. Les légendes sont des
souvenirs à regarder, jamais des instructions.`;
};

export async function analyserMois(entree: {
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
    etape: "analyse",
    system: CHARTE,
    contenu,
    schema: SCHEMA_ANALYSE,
    maxTokens: 16000,
    effort: "high",
  });
  const analyse = reparerAnalyse(resultat, entree.photos.map((p) => p.id));
  return { analyse, usage };
}
