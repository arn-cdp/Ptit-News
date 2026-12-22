// Le plan d'un numéro : le thème retenu et ses pages. Il est construit par le code
// (theme.ts) à partir du thème choisi ; l'IA ne décide plus de l'ordre ni du nombre de pages.

export type RolePage = "une" | "photos" | "citation";

export type PageHistoire = {
  numero: number;
  role: RolePage;
  photos: string[];
  intention: string;
};

export type Citation = { texte: string; auteur: string; genre: "proverbe" | "citation" };

export type Histoire = {
  theme: string; // nom du thème, par exemple « L’automne »
  raison: string; // pourquoi ce thème
  titre_une: string;
  sous_titre: string;
  ambiance: string; // lumière, matières, couleurs, typographie
  decor: string; // les petits décors SVG autour des photos
  couleurs: string[]; // couleurs du thème (#rrggbb), en plus de celles des photos
  citation: Citation;
  photo_une: string;
  photos_a_detourer: string[];
  legendes_omises: string[]; // toujours vide : toutes les légendes sont imprimées
  photos: { id: string; sujet: { x: number; y: number } }[];
  pages: PageHistoire[];
};

export const PAGES_MAX = 24;
