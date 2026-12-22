// Les textes de la famille dans la gazette (choix C8) : légendes, prénoms et dates
// sont imprimés mot pour mot. L'IA écrit seulement des balises {{legende:p3}},
// {{prenom:p3}}, {{date:p3}} ; le code les remplace par le vrai texte.

export type TextesPhoto = { legende: string; prenom: string; date: string };
export type Textes = Record<string, TextesPhoto>; // clé : identifiant court (p1, p2…)

const CHAMPS = { legende: "legende", prenom: "prenom", date: "date" } as const;

// Échappe le texte : une légende contenant du HTML reste du texte
export function echapper(texte: string) {
  return texte.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// Remplace les balises par les vrais textes, chacun dans un <span data-legende="p3">.
// Les attributs data-legende/prenom/date écrits par l'IA sont d'abord retirés :
// seul le code peut marquer un texte comme venant de la famille.
export function remplacerBalises(html: string, textes: Textes) {
  const inconnues: string[] = [];
  const nettoye = html.replace(/\sdata-(legende|prenom|date)(\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/gi, "");
  const resultat = nettoye.replace(/\{\{\s*(legende|prenom|date)\s*:\s*([a-z0-9]+)\s*\}\}/gi, (_, champ: string, id: string) => {
    const nom = CHAMPS[champ.toLowerCase() as keyof typeof CHAMPS];
    const texte = textes[id]?.[nom];
    if (texte === undefined) {
      inconnues.push(`{{${champ}:${id}}}`);
      return "";
    }
    return `<span data-${nom}="${id}">${echapper(texte)}</span>`;
  });
  return { html: resultat, inconnues };
}
