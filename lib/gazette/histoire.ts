// Étape 1 (L4-06) : le résultat attendu de l'IA, puis sa vérification et sa réparation
// par le code. Aucun appel ici : ce fichier se teste sans rien payer.

export type FormatDessin = "portrait" | "paysage" | "carre";

export type PageHistoire = {
  numero: number;
  role: string;
  photos: string[];
  dessins: string[];
  intention: string;
};

export type Histoire = {
  histoire_trouvee: boolean;
  fil: string;
  titre_une: string;
  sous_titre: string;
  ambiance: string;
  style_dessins: string;
  dessins: { id: string; description: string; format: FormatDessin }[];
  photo_une: string;
  photos_a_detourer: string[];
  legendes_omises: string[]; // légendes que l'IA choisit de ne pas reprendre (jamais modifiées)
  photos: { id: string; sujet: { x: number; y: number } }[];
  pages: PageHistoire[];
};

export const PAGES_MIN = 8;
export const PAGES_MAX = 24;
export const DESSINS_MAX = 4;
export const DETOURAGES_MAX = 2;

// Le schéma JSON envoyé à Claude (structured outputs) : chaque objet liste ses clés
const chaine = { type: "string" };
const listeIds = { type: "array", items: { type: "string" } };
export const SCHEMA_HISTOIRE = {
  type: "object",
  additionalProperties: false,
  required: [
    "histoire_trouvee", "fil", "titre_une", "sous_titre", "ambiance", "style_dessins", "dessins",
    "photo_une", "photos_a_detourer", "legendes_omises", "photos", "pages",
  ],
  properties: {
    histoire_trouvee: { type: "boolean" },
    fil: { ...chaine, description: "L’histoire du mois ou, à défaut, son thème, en 2 phrases." },
    titre_une: chaine,
    sous_titre: chaine,
    ambiance: { ...chaine, description: "Décor, lumière, saison." },
    style_dessins: { ...chaine, description: "Un seul style pour tous les dessins du numéro, en anglais, précis." },
    dessins: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "description", "format"],
        properties: {
          id: chaine,
          description: { ...chaine, description: "Ce que montre le dessin, en anglais, sans visage reconnaissable ni texte." },
          format: { type: "string", enum: ["portrait", "paysage", "carre"] },
        },
      },
    },
    photo_une: chaine,
    photos_a_detourer: listeIds,
    legendes_omises: listeIds,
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
    pages: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["numero", "role", "photos", "dessins", "intention"],
        properties: {
          numero: { type: "integer" },
          role: chaine,
          photos: listeIds,
          dessins: listeIds,
          intention: chaine,
        },
      },
    },
  },
} as const;

const borner = (v: unknown, min: number, max: number, defaut: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : defaut;
const texte = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Vérifie et répare le plan renvoyé par l'IA. idsDansLOrdre : les photos du mois,
// de la plus ancienne à la plus récente. Renvoie le plan sûr et la liste des corrections.
export function reparerHistoire(brut: unknown, idsDansLOrdre: string[]) {
  const corrections: string[] = [];
  const b = (brut ?? {}) as Partial<Histoire>;
  const ids = new Set(idsDansLOrdre);
  const valides = (liste: unknown) => (Array.isArray(liste) ? liste.filter((x): x is string => ids.has(x)) : []);

  // Dessins : 0 à 4, renumérotés d1…d4
  const renommage = new Map<string, string>();
  const dessins = (Array.isArray(b.dessins) ? b.dessins : [])
    .filter((d) => d && texte(d.description))
    .slice(0, DESSINS_MAX)
    .map((d, i) => {
      const id = `d${i + 1}`;
      renommage.set(String(d.id), id);
      const format: FormatDessin = ["portrait", "paysage", "carre"].includes(d.format) ? d.format : "paysage";
      return { id, description: texte(d.description, 1500), format };
    });
  if (Array.isArray(b.dessins) && b.dessins.length > dessins.length) corrections.push(`dessins ramenés à ${dessins.length}`);

  // Pages : chaque photo une seule fois, la première occurrence gagne
  const dejaPlacees = new Set<string>();
  let pages: PageHistoire[] = (Array.isArray(b.pages) ? b.pages : []).map((p) => {
    const photos = valides(p?.photos).filter((id) => !dejaPlacees.has(id) && dejaPlacees.add(id));
    const dessinsPage = (Array.isArray(p?.dessins) ? p.dessins : [])
      .map((d) => renommage.get(String(d)))
      .filter((d): d is string => !!d);
    return { numero: 0, role: texte(p?.role, 60) || "page", photos, dessins: [...new Set(dessinsPage)], intention: texte(p?.intention, 600) };
  });
  if (pages.length === 0) {
    pages = [{ numero: 0, role: "une", photos: [], dessins: [], intention: "La une du numéro." }];
    corrections.push("aucune page reçue : plan reconstruit");
  }

  // Photo de une : valide, sinon la première du mois ; toujours sur la page 1
  const photoUne = ids.has(String(b.photo_une)) ? String(b.photo_une) : idsDansLOrdre[0] ?? "";
  if (photoUne !== b.photo_une) corrections.push("photo de une remplacée");
  if (photoUne) {
    for (const p of pages) p.photos = p.photos.filter((id) => id !== photoUne);
    pages[0].photos.unshift(photoUne);
    dejaPlacees.add(photoUne);
  }

  // Photos oubliées : ajoutées, deux par page, après les pages existantes
  const oubliees = idsDansLOrdre.filter((id) => !dejaPlacees.has(id));
  if (oubliees.length > 0) {
    corrections.push(`${oubliees.length} photo(s) oubliée(s) ajoutée(s)`);
    for (let i = 0; i < oubliees.length; i += 2) {
      pages.push({ numero: 0, role: "souvenirs", photos: oubliees.slice(i, i + 2), dessins: [], intention: "Les photos restantes du mois, dans l’ordre des dates." });
    }
  }

  // Pas d'histoire : les photos suivent l'ordre des dates (la une garde la sienne)
  const histoireTrouvee = b.histoire_trouvee === true;
  if (!histoireTrouvee) {
    const ordre = idsDansLOrdre.filter((id) => id !== photoUne);
    let k = 0;
    for (const [i, p] of pages.entries()) {
      const garde = i === 0 && photoUne ? 1 : 0;
      p.photos = [...p.photos.slice(0, garde), ...ordre.slice(k, k + p.photos.length - garde)];
      k += p.photos.length - garde;
    }
  }

  // Trop de pages : les dernières sont fusionnées avec la précédente
  while (pages.length > PAGES_MAX) {
    const derniere = pages.pop()!;
    const avant = pages[pages.length - 1];
    avant.photos.push(...derniere.photos);
    avant.dessins = [...new Set([...avant.dessins, ...derniere.dessins])];
    corrections.push("pages fusionnées pour rester sous 24");
  }
  // Multiple de 4, entre 8 et 24 : pages d'ambiance ajoutées avant la dernière
  const cible = Math.min(PAGES_MAX, Math.max(PAGES_MIN, Math.ceil(pages.length / 4) * 4));
  if (pages.length < cible) corrections.push(`${cible - pages.length} page(s) d’ambiance ajoutée(s) pour arriver à ${cible}`);
  while (pages.length < cible) {
    pages.splice(Math.max(1, pages.length - 1), 0, {
      numero: 0,
      role: "respiration",
      photos: [],
      dessins: [],
      intention: "Page d’ambiance : un grand dessin ou un court texte de la rédaction, en lien avec le fil du mois.",
    });
  }
  pages.forEach((p, i) => (p.numero = i + 1));

  // Sujet de chaque photo (0 à 1), centre par défaut
  const sujets = new Map((Array.isArray(b.photos) ? b.photos : []).map((p) => [String(p?.id), p?.sujet]));
  const photos = idsDansLOrdre.map((id) => ({
    id,
    sujet: { x: borner(sujets.get(id)?.x, 0, 1, 0.5), y: borner(sujets.get(id)?.y, 0, 1, 0.5) },
  }));

  const histoire: Histoire = {
    histoire_trouvee: histoireTrouvee,
    fil: texte(b.fil, 600),
    titre_une: texte(b.titre_une, 80),
    sous_titre: texte(b.sous_titre, 160),
    ambiance: texte(b.ambiance, 400),
    style_dessins: texte(b.style_dessins, 400),
    dessins,
    photo_une: photoUne,
    photos_a_detourer: [...new Set(valides(b.photos_a_detourer))].slice(0, DETOURAGES_MAX),
    legendes_omises: [...new Set(valides(b.legendes_omises))],
    photos,
    pages,
  };
  return { histoire, corrections };
}
