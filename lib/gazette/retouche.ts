import { echapper } from "./textes.ts";

// Corriger un texte de la rédaction (L4-11) : le gestionnaire modifie une phrase écrite par
// l'IA (titre, chapeau, petite note). Les légendes, prénoms et dates restent des balises
// {{…}} : ils ne sont jamais proposés ici, et un texte corrigé ne peut pas en contenir.

export const TEXTE_MAX = 400;

export type TexteDeLaPage = { index: number; texte: string };

const ENTITES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", rsquo: "’", lsquo: "‘", hellip: "…", laquo: "«", raquo: "»", ndash: "–", mdash: "—" };

// « L&rsquo;automne&nbsp;! » → « L’automne ! »
export function decoder(texte: string) {
  return texte.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tout, nom: string) => {
    if (nom[0] === "#") {
      const code = nom[1] === "x" || nom[1] === "X" ? parseInt(nom.slice(2), 16) : parseInt(nom.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : tout;
    }
    return ENTITES[nom.toLowerCase()] ?? tout;
  });
}

// Découpe le HTML en balises et en morceaux de texte, en sautant <style> et <script>
function morceaux(html: string) {
  const liste = html.split(/(<[^>]*>)/);
  const texte: boolean[] = [];
  let ignore = false;
  for (const m of liste) {
    if (m.startsWith("<")) {
      if (/^<(style|script)\b/i.test(m)) ignore = true;
      if (/^<\/(style|script)\b/i.test(m)) ignore = false;
      texte.push(false);
    } else texte.push(!ignore);
  }
  return { liste, texte };
}

// Les textes de la rédaction d'une page, dans l'ordre de lecture du code
export function textesDeLaPage(html: string): TexteDeLaPage[] {
  const { liste, texte } = morceaux(html);
  const resultat: TexteDeLaPage[] = [];
  liste.forEach((m, i) => {
    if (!texte[i] || m.includes("{{")) return;
    const lisible = decoder(m).replace(/\s+/g, " ").trim();
    if (lisible && /[\p{L}\p{N}]/u.test(lisible)) resultat.push({ index: i, texte: lisible });
  });
  return resultat;
}

export class ErreurRetouche extends Error {}

// Remplace un texte de la rédaction, sans toucher au reste de la page
export function remplacerTexte(html: string, index: number, nouveau: string) {
  const propre = nouveau.replace(/\s+/g, " ").trim();
  if (!propre) throw new ErreurRetouche("Le texte ne peut pas être vide.");
  if (propre.length > TEXTE_MAX) throw new ErreurRetouche(`Le texte dépasse ${TEXTE_MAX} caractères.`);
  if (/[{}]{2}/.test(propre)) throw new ErreurRetouche("Les accolades doubles ne sont pas permises.");
  if (!textesDeLaPage(html).some((t) => t.index === index)) throw new ErreurRetouche("Ce texte n’existe plus sur la page.");
  const { liste } = morceaux(html);
  const avant = liste[index].match(/^\s*/)?.[0] ?? "";
  const apres = liste[index].match(/\s*$/)?.[0] ?? "";
  liste[index] = avant + echapper(propre) + apres;
  return liste.join("");
}
