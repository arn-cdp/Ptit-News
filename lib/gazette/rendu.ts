import { avecDocument, imagesDe, FORMAT_IMPRIMEUR, type FournirRessource } from "./moteur.ts";
import { controlerHtml, controlerPages, type Attendu, type Defaut } from "./controles.ts";
import { remplacerBalises, type Textes } from "./textes.ts";
import { assemblerPages, type PageEcrite, type Style } from "./etape-pages.ts";
import type { Histoire } from "./histoire.ts";
import type { PageRendue } from "./etape-relecture.ts";

// Assemble les pages, remet les vrais textes de la famille, rend le tout dans le navigateur
// isolé et contrôle chaque page. Sert à la relecture (L4-10) puis à la fabrication des PDF.

export function attenduPour(histoire: Histoire, textes: Textes): Attendu {
  return {
    format: FORMAT_IMPRIMEUR,
    fondPerdu: 3,
    textes,
    pages: histoire.pages.length,
    photosParPage: Object.fromEntries(histoire.pages.map((p) => [p.numero, p.photos])),
    legendesAttendues: histoire.pages.flatMap((p) => p.photos).filter((id) => !histoire.legendes_omises.includes(id)),
  };
}

export function documentDu(style: Style, pages: PageEcrite[], nombreDePages: number, textes: Textes, secours: (n: number) => PageEcrite) {
  const a = assemblerPages(pages, nombreDePages, secours);
  const { html, inconnues } = remplacerBalises(a.corps, textes);
  return { document: { css: `${style.css}\n${a.css}`, corps: html, format: FORMAT_IMPRIMEUR }, pagesDeSecours: a.pagesDeSecours, inconnues };
}

export async function rendreEtControler(options: {
  style: Style;
  pages: PageEcrite[];
  histoire: Histoire;
  textes: Textes;
  fournir: FournirRessource;
  secours: (n: number) => PageEcrite;
}): Promise<PageRendue[]> {
  const n = options.histoire.pages.length;
  const { document, inconnues } = documentDu(options.style, options.pages, n, options.textes, options.secours);
  const parNumero = new Map(options.pages.map((p) => [p.numero, p]));
  const { images, defauts } = await avecDocument(document, options.fournir, async (page, bloquees) => ({
    defauts: await controlerPages(page, attenduPour(options.histoire, options.textes), bloquees),
    images: await imagesDe(page, 1),
  }));
  const tous: Defaut[] = [...controlerHtml(document.corps), ...defauts];
  for (const id of inconnues) {
    tous.push({ page: 0, code: "balise", gravite: "bloquant", message: `La balise de « ${id} » ne correspond à aucune photo du numéro.` });
  }
  return Array.from({ length: n }, (_, i) => ({
    page: parNumero.get(i + 1) ?? options.secours(i + 1),
    image: images[i],
    defauts: tous.filter((d) => d.page === i + 1),
  }));
}
