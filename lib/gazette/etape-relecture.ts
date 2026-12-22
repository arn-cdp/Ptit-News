import type Anthropic from "@anthropic-ai/sdk";
import { CHARTE } from "./charte.ts";
import { demanderJson } from "./ia.ts";
import { estBloquant, type Defaut } from "./controles.ts";
import { dossier, REGLES_TECHNIQUES, SCHEMA_PAGES, type EntreePages, type PageEcrite, type Style } from "./etape-pages.ts";

// Étape 5 (L4-10) : Claude regarde ses pages en image, avec la liste des défauts trouvés
// par le code, et renvoie seulement les pages qu'il corrige. 2 tours au maximum.
// On garde la meilleure version de chaque page ; une page encore en défaut bloquant
// passe en page de secours (choix C17). Aucun numéro ne sort avec un défaut bloquant.

export const TOURS_MAX = 2;
const PAGES_PAR_REQUETE = 4;

export type PageRendue = { page: PageEcrite; image: Uint8Array; defauts: Defaut[] };

// Note d'une version de page : moins il y a de défauts, mieux c'est
export const note = (defauts: Defaut[]) => defauts.filter(estBloquant).length * 100 + defauts.filter((d) => !estBloquant(d)).length;

// Les pages à envoyer en relecture. Au premier tour, toutes : Claude voit aussi ce que le code
// ne sait pas mesurer (visage coupé, texte illisible sur une photo, page trop vide).
// Au second tour, seulement celles qui ont encore un défaut bloquant.
export function pagesARelire(rendues: PageRendue[], tour: number) {
  return rendues.filter((r) => tour === 1 || r.defauts.some(estBloquant)).map((r) => r.page.numero);
}

// Une requête de relecture pour un groupe de pages (4 au plus, pour rester sous 300 s)
export async function corrigerGroupe(e: EntreePages, style: Style, rendues: PageRendue[], tour: number, commun?: Anthropic.ContentBlockParam[]) {
  const contenu: Anthropic.ContentBlockParam[] = [
    ...(commun ?? (await dossier(e))),
    {
      type: "text",
      text: `ÉTAPE 5 : RELECTURE, TOUR ${tour}

Tu as composé ces pages. Voici chacune en image, telle qu’elle sera imprimée (216 × 303 mm,
dont 3 mm coupés sur chaque bord), avec son code et les défauts trouvés par le contrôle automatique.

${REGLES_TECHNIQUES}

LA FEUILLE DE STYLE COMMUNE (ne la change pas)
<css>
${style.css}
</css>

Pour chaque page :
1. Corrige TOUS les défauts bloquants listés, sans exception.
2. Regarde l’image : visage ou sujet coupé, texte peu lisible sur une photo, éléments qui se
   chevauchent mal, page déséquilibrée, légende trop petite. Corrige ce qui gêne vraiment.
3. Garde l’idée et la composition de la page : on corrige, on ne refait pas tout.
4. Si une page n’a ni défaut bloquant ni problème visible, ne la renvoie pas.
Renvoie seulement les pages corrigées, complètes (css et html entiers), au même format
qu’avant. Les balises {{legende:pX}}, {{prenom:pX}}, {{date:pX}} restent des balises.`,
    },
  ];
  for (const r of rendues) {
    const liste = r.defauts.length
      ? r.defauts.map((d) => `- [${d.gravite}] ${d.message}`).join("\n")
      : "- aucun défaut trouvé par le code";
    contenu.push(
      { type: "text", text: `PAGE ${r.page.numero}\nDéfauts :\n${liste}` },
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: Buffer.from(r.image).toString("base64") } },
      { type: "text", text: `Code actuel de la page ${r.page.numero} :\n<css>\n${r.page.css}\n</css>\n<html>\n${r.page.html}\n</html>` }
    );
  }
  const numeros = rendues.map((r) => r.page.numero);
  const { resultat, usage } = await demanderJson<{ pages: PageEcrite[] }>({
    etape: `relecture ${tour} : ${numeros.join("-")}`,
    system: CHARTE,
    contenu,
    schema: SCHEMA_PAGES,
    maxTokens: 48000,
    effort: "high",
  });
  const pages = (Array.isArray(resultat?.pages) ? resultat.pages : []).filter(
    (p) => numeros.includes(p.numero) && typeof p.html === "string" && typeof p.css === "string"
  );
  return { pages, usage };
}

// Découpe la relecture en requêtes de 4 pages
export function requetesDeRelecture(numeros: number[]) {
  const liste: number[][] = [];
  for (let i = 0; i < numeros.length; i += PAGES_PAR_REQUETE) liste.push(numeros.slice(i, i + PAGES_PAR_REQUETE));
  return liste;
}

// Garde, pour chaque page, la meilleure version vue jusqu'ici
export function meilleures(versions: Map<number, PageRendue[]>) {
  const choix = new Map<number, PageRendue>();
  for (const [numero, liste] of versions) {
    // à note égale, la plus récente (corrigée) l'emporte
    choix.set(numero, liste.reduce((meilleure, v) => (note(v.defauts) <= note(meilleure.defauts) ? v : meilleure)));
  }
  return choix;
}

// La relecture complète, pour un essai local ou une suite de requêtes.
// rendre : assemble et rend les pages données, renvoie une PageRendue par page.
export async function relireNumero(options: {
  entree: EntreePages;
  style: Style;
  pages: PageEcrite[];
  rendre: (pages: PageEcrite[]) => Promise<PageRendue[]>;
  secours: (numero: number) => PageEcrite;
}) {
  const { entree, style } = options;
  const commun = await dossier(entree);
  const versions = new Map<number, PageRendue[]>();
  const noter = (rendues: PageRendue[]) => {
    for (const r of rendues) versions.set(r.page.numero, [...(versions.get(r.page.numero) ?? []), r]);
  };
  let cout = 0;
  let courantes = await options.rendre(options.pages);
  noter(courantes);

  for (let tour = 1; tour <= TOURS_MAX; tour++) {
    const aRelire = pagesARelire(courantes, tour);
    if (aRelire.length === 0) break;
    const parNumero = new Map(courantes.map((r) => [r.page.numero, r]));
    const resultats = await Promise.all(
      requetesDeRelecture(aRelire).map((g) => corrigerGroupe(entree, style, g.map((n) => parNumero.get(n)!), tour, commun))
    );
    const corrigees = new Map<number, PageEcrite>();
    for (const r of resultats) {
      cout += r.usage.cout;
      for (const p of r.pages) corrigees.set(p.numero, p);
    }
    if (corrigees.size === 0) break;
    // On rend le numéro avec les meilleures versions, en remplaçant les pages corrigées
    const base = meilleures(versions);
    const essai = [...base.values()].map((r) => corrigees.get(r.page.numero) ?? r.page).sort((a, b) => a.numero - b.numero);
    const rendues = await options.rendre(essai);
    noter(rendues.filter((r) => corrigees.has(r.page.numero)));
    courantes = [...meilleures(versions).values()].sort((a, b) => a.page.numero - b.page.numero);
  }

  // Une page encore en défaut bloquant passe en page de secours
  const finales = [...meilleures(versions).values()].sort((a, b) => a.page.numero - b.page.numero);
  const pagesDeSecours = finales.filter((r) => r.defauts.some(estBloquant)).map((r) => r.page.numero);
  const pages = finales.map((r) => (pagesDeSecours.includes(r.page.numero) ? options.secours(r.page.numero) : r.page));
  return { pages, pagesDeSecours, cout, versions };
}
