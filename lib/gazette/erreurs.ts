// Les erreurs de la composition, en phrases claires pour l'écran (L4-13).
// Sans import « @/… » : utilisable dans les tests node --test.
import { ETAPES } from "./etapes.ts";
import { ErreurIA, messagePanneIA } from "./ia.ts";

export class ErreurComposition extends Error {}

// Un message clair pour l'écran, quelle que soit l'erreur
export function messageErreur(erreur: unknown, etape: string) {
  if (erreur instanceof ErreurComposition || erreur instanceof ErreurIA) return erreur.message;
  const panne = messagePanneIA(erreur);
  if (panne) return panne;
  const libelle = ETAPES.find((e) => e.cle === etape)?.libelle ?? "Cette étape";
  return `${libelle} : l’étape a échoué. Tu peux la reprendre.`;
}
