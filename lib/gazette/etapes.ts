import type { PageEcrite, Style } from "./etape-pages.ts";

// Les étapes de la composition vues par l'écran, dans l'ordre (sans code serveur :
// ce fichier est aussi lu par l'écran La Gazette).
export const ETAPES = [
  { cle: "histoire", libelle: "L’histoire du mois" },
  { cle: "dessins", libelle: "Les dessins" },
  { cle: "outils", libelle: "Les couleurs et le détourage" },
  { cle: "style", libelle: "Le style du numéro" },
  { cle: "groupes", libelle: "La mise en page" },
  { cle: "relecture", libelle: "La relecture des pages" },
  { cle: "apercu", libelle: "L’aperçu" },
] as const;
export type CleEtape = (typeof ETAPES)[number]["cle"];

// Ce qui est enregistré dans la colonne « pages » d'un numéro
export type PagesStockees = {
  style?: Style;
  ecrites?: PageEcrite[]; // écrites par l'IA (étape 4)
  finales?: PageEcrite[]; // après relecture (étape 5), puis retouches du gestionnaire
  secours?: number[]; // pages remplacées par une page de secours
  inventions?: number; // phrases inventées retirées à la relecture
  version: number; // version de l'aperçu (images des pages)
  images?: string[]; // chemins des images de l'aperçu, page 1 en premier
  refaites: number; // pages refaites à la demande du gestionnaire
};

// La colonne « pages », ou un départ vide
export function pagesDe(g: { pages: unknown }) {
  return (g.pages as unknown as PagesStockees | null) ?? { version: 0, refaites: 0 };
}

// L'étape à faire maintenant, d'après ce qui est enregistré
export function etapeDe(g: { etape: string; pages: unknown }): CleEtape | "fini" {
  const pages = pagesDe(g);
  if (g.etape === "fini") return "fini";
  if (g.etape === "pages") return pages.style ? "groupes" : "style";
  if (g.etape === "relecture") return pages.finales ? "apercu" : "relecture";
  return g.etape as CleEtape;
}

// Familles autorisées à composer avec l'IA (choix C14), séparées par des virgules
export function familleAutorisee(idFamille: string) {
  return (process.env.GAZETTE_IA_FAMILLES ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .includes(idFamille);
}
