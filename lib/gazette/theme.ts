import { PAGES_MAX, type Citation, type Histoire, type PageHistoire } from "./histoire.ts";

// Étape 1 : le thème du mois. L'IA propose jusqu'à 3 thèmes tirés de liens entre les photos,
// et un thème pour chacun des 4 critères de secours. Le compositeur choisit ; le code construit
// ensuite le plan des pages. Aucun appel ici : ce fichier se teste sans rien payer.

export type Theme = {
  nom: string;
  raison: string;
  photos: string[]; // photos qui fondent le lien (vide pour un critère)
  titre_une: string;
  sous_titre: string;
  ambiance: string;
  decor: string;
  couleurs: string[];
  photo_une: string;
  detourer: boolean;
  citation: Citation;
};

export const CRITERES = [
  { cle: "saison", libelle: "La saison du mois" },
  { cle: "calendrier", libelle: "La fête ou le moment du calendrier" },
  { cle: "couleurs", libelle: "Les couleurs des photos" },
  { cle: "classique", libelle: "Album de famille classique" },
] as const;
export type CleCritere = (typeof CRITERES)[number]["cle"];

export type Analyse = {
  liens: Theme[]; // 0 à 3
  criteres: Record<CleCritere, Theme>;
  photos: { id: string; sujet: { x: number; y: number } }[];
};

export type Choix = { type: "lien"; index: number } | { type: "critere"; cle: CleCritere };

export const LIENS_MAX = 3;
export const PHOTOS_PAR_PAGE_MAX = 3; // des photos assez grandes, avec leur légende lisible
export const PHOTOS_MIN = 3; // une + au moins 2 photos à l'intérieur
const MOTS_SOUS_TITRE = 8;

// Le schéma JSON envoyé à Claude (structured outputs)
const chaine = { type: "string" };
const SCHEMA_THEME = {
  type: "object",
  additionalProperties: false,
  required: ["nom", "raison", "photos", "titre_une", "sous_titre", "ambiance", "decor", "couleurs", "photo_une", "detourer", "citation"],
  properties: {
    nom: chaine,
    raison: chaine,
    photos: { type: "array", items: chaine },
    titre_une: chaine,
    sous_titre: chaine,
    ambiance: chaine,
    decor: chaine,
    couleurs: { type: "array", items: chaine },
    photo_une: chaine,
    detourer: { type: "boolean" },
    citation: {
      type: "object",
      additionalProperties: false,
      required: ["texte", "auteur", "genre"],
      properties: { texte: chaine, auteur: chaine, genre: { type: "string", enum: ["proverbe", "citation"] } },
    },
  },
};
export const SCHEMA_ANALYSE = {
  type: "object",
  additionalProperties: false,
  required: ["liens", "criteres", "photos"],
  properties: {
    liens: { type: "array", items: SCHEMA_THEME },
    criteres: {
      type: "object",
      additionalProperties: false,
      required: CRITERES.map((c) => c.cle),
      properties: Object.fromEntries(CRITERES.map((c) => [c.cle, SCHEMA_THEME])),
    },
    photos: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "sujet"],
        properties: {
          id: chaine,
          sujet: {
            type: "object",
            additionalProperties: false,
            required: ["x", "y"],
            properties: { x: { type: "number" }, y: { type: "number" } },
          },
        },
      },
    },
  },
};

const texte = (v: unknown, max = 400) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const borner = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5);
const couleur = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : null);

// Garde les 8 premiers mots du sous-titre
export function courtSousTitre(v: unknown) {
  const mots = texte(v, 120).split(" ").filter(Boolean);
  return mots.slice(0, MOTS_SOUS_TITRE).join(" ");
}

function reparerTheme(brut: unknown, ids: string[], nomParDefaut: string): Theme {
  const t = (brut ?? {}) as Record<string, unknown>;
  const c = (t.citation ?? {}) as Record<string, unknown>;
  const photoUne = typeof t.photo_une === "string" && ids.includes(t.photo_une) ? t.photo_une : ids[0];
  const genre = c.genre === "citation" ? "citation" : "proverbe";
  return {
    nom: texte(t.nom, 60) || nomParDefaut,
    raison: texte(t.raison, 300),
    photos: Array.isArray(t.photos) ? [...new Set(t.photos.filter((id): id is string => typeof id === "string" && ids.includes(id)))] : [],
    titre_une: texte(t.titre_une, 60) || texte(t.nom, 60) || nomParDefaut,
    sous_titre: courtSousTitre(t.sous_titre),
    ambiance: texte(t.ambiance, 600),
    decor: texte(t.decor, 600),
    couleurs: (Array.isArray(t.couleurs) ? t.couleurs : []).map(couleur).filter((x): x is string => !!x).slice(0, 6),
    photo_une: photoUne,
    detourer: t.detourer === true,
    citation: {
      texte: texte(c.texte, 240),
      // Un proverbe n'a pas d'auteur : rien à attribuer de travers
      auteur: genre === "citation" ? texte(c.auteur, 80) : "",
      genre: genre === "citation" && !texte(c.auteur, 80) ? "proverbe" : genre,
    },
  };
}

// Vérifie et répare la réponse de l'IA : identifiants connus, 3 liens au plus (et chacun
// fondé sur au moins 2 photos), les 4 critères toujours présents, textes bornés.
export function reparerAnalyse(brut: unknown, idsDansLOrdre: string[]): Analyse {
  const a = (brut ?? {}) as Record<string, unknown>;
  const liens = (Array.isArray(a.liens) ? a.liens : [])
    .map((l) => reparerTheme(l, idsDansLOrdre, "Le thème du mois"))
    .filter((l) => l.photos.length >= 2)
    .slice(0, LIENS_MAX);
  const bruts = (a.criteres ?? {}) as Record<string, unknown>;
  const criteres = Object.fromEntries(
    CRITERES.map((c) => [c.cle, reparerTheme(bruts[c.cle], idsDansLOrdre, c.libelle)])
  ) as Record<CleCritere, Theme>;
  const sujets = new Map<string, { x: number; y: number }>();
  for (const p of Array.isArray(a.photos) ? a.photos : []) {
    const q = p as { id?: unknown; sujet?: { x?: unknown; y?: unknown } };
    if (typeof q.id === "string" && idsDansLOrdre.includes(q.id)) sujets.set(q.id, { x: borner(q.sujet?.x), y: borner(q.sujet?.y) });
  }
  const photos = idsDansLOrdre.map((id) => ({ id, sujet: sujets.get(id) ?? { x: 0.5, y: 0.5 } }));
  return { liens, criteres, photos };
}

export function themeChoisi(analyse: Analyse, choix: Choix): Theme | null {
  if (choix.type === "lien") return analyse.liens[choix.index] ?? null;
  return analyse.criteres[choix.cle] ?? null;
}

// Le plan des pages, fait par le code : la une (une seule photo), les pages de photos dans
// l'ordre des dates (3 au plus par page, réparties à parts égales), la citation en dernier.
// Le nombre de pages est le plus petit multiple de 4 possible (4 au minimum, 24 au maximum).
export function planDesPages(idsDansLOrdre: string[], photoUne: string): PageHistoire[] {
  const interieur = idsDansLOrdre.filter((id) => id !== photoUne);
  let pagesPhotos = Math.max(1, Math.ceil(interieur.length / PHOTOS_PAR_PAGE_MAX));
  let total = Math.min(PAGES_MAX, Math.max(4, Math.ceil((pagesPhotos + 2) / 4) * 4));
  pagesPhotos = Math.min(total - 2, Math.max(1, interieur.length));
  total = pagesPhotos + 2;
  // Moins de photos que de pages à remplir : on reste sur un multiple de 4 en réduisant
  if (total % 4 !== 0) total = Math.max(4, Math.floor(total / 4) * 4);
  pagesPhotos = total - 2;

  const pages: PageHistoire[] = [
    { numero: 1, role: "une", photos: [photoUne], intention: "La une : une seule photo, le titre du thème, le sous-titre, le numéro et le mois." },
  ];
  const base = Math.floor(interieur.length / pagesPhotos);
  let reste = interieur.length % pagesPhotos;
  let i = 0;
  for (let n = 0; n < pagesPhotos; n++) {
    const taille = base + (reste-- > 0 ? 1 : 0);
    const photos = interieur.slice(i, i + taille);
    i += taille;
    pages.push({
      numero: n + 2,
      role: "photos",
      photos,
      intention: `Page de photos (${photos.length}) : une composition soignée et différente des pages voisines, chaque photo avec sa légende, son prénom et sa date. Aucun autre texte. De petits décors du thème autour des photos, jamais dessus.`,
    });
  }
  pages.push({
    numero: total,
    role: "citation",
    photos: [],
    intention: "La dernière page : la citation ou le proverbe du thème, en grand, avec de petits décors.",
  });
  return pages;
}

// Le plan complet du numéro, à partir du thème choisi
export function planDuNumero(analyse: Analyse, theme: Theme, idsDansLOrdre: string[]): Histoire {
  return {
    theme: theme.nom,
    raison: theme.raison,
    titre_une: theme.titre_une,
    sous_titre: theme.sous_titre,
    ambiance: theme.ambiance,
    decor: theme.decor,
    couleurs: theme.couleurs,
    citation: theme.citation,
    photo_une: theme.photo_une,
    photos_a_detourer: theme.detourer ? [theme.photo_une] : [],
    legendes_omises: [theme.photo_une], // la une n'imprime pas sa légende : seulement le titre
    photos: analyse.photos,
    pages: planDesPages(idsDansLOrdre, theme.photo_une),
  };
}
