import type { PageEcrite, Style } from "./etape-pages.ts";

// Les étapes de la composition vues par l'écran, dans l'ordre (sans code serveur :
// ce fichier est aussi lu par l'écran La Gazette).
export const ETAPES = [
  { cle: "histoire", libelle: "L’analyse des photos" },
  { cle: "choix", libelle: "Ton choix de thème" },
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
export function etapeDe(g: { etape: string; pages: unknown; histoire?: unknown }): CleEtape | "fini" {
  const pages = pagesDe(g);
  if (g.etape === "fini") return "fini";
  // L'analyse est faite : on attend le choix du thème
  if (g.etape === "histoire") return g.histoire ? "choix" : "histoire";
  if (g.etape === "pages") return pages.style ? "groupes" : "style";
  if (g.etape === "relecture") return pages.finales ? "apercu" : "relecture";
  return g.etape as CleEtape;
}

// Familles autorisées à composer avec l'IA (choix C14), séparées par des virgules.
// « * » : toutes les familles (seul l'administrateur compose, la dépense reste maîtrisée).
export function familleAutorisee(idFamille: string) {
  const liste = (process.env.GAZETTE_IA_FAMILLES ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return !!idFamille && (liste.includes("*") || liste.includes(idFamille));
}

// Les seules personnes qui composent la gazette, par identifiant d'utilisateur (séparés par des virgules)
export function estCompositeur(idUtilisateur: string | null | undefined) {
  if (!idUtilisateur) return false;
  return (process.env.GAZETTE_IA_COMPOSITEURS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .includes(idUtilisateur);
}
