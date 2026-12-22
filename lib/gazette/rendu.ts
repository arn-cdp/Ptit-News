import { avecDocument, imagesDe, FORMAT_IMPRIMEUR, type FournirRessource } from "./moteur.ts";
import { controlerHtml, controlerPages, type Attendu, type Defaut } from "./controles.ts";
import { remplacerBalises, type Textes } from "./textes.ts";
import { assemblerPages, type PageEcrite, type Style } from "./etape-pages.ts";
import type { Histoire } from "./histoire.ts";
import type { PageRendue } from "./etape-relecture.ts";
import { textesDeLaPage } from "./retouche.ts";

const MOIS = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre";
const mots = (texte: string) => texte.toLowerCase().replace(/[’']/g, " ").match(/[\p{L}\p{N}]+/gu) ?? [];

// Les mots permis selon le rôle de la page (null : aucun texte de rédaction)
function motsPermis(histoire: Histoire, role: string | undefined): Set<string> | null {
  if (role === "une") {
    return new Set(mots(`${histoire.titre_une} ${histoire.sous_titre} P’tit News n° no numéro ${MOIS}`));
  }
  if (role === "citation") return new Set(mots(`${histoire.citation.texte} ${histoire.citation.auteur}`));
  return null;
}

// Aucun texte de rédaction en dehors de ce qui est prévu : rien sur les pages de photos
// (seulement les balises et le numéro de page) ; sur la une et la page de citation,
// seulement les mots du titre, du sous-titre, du numéro et du mois, ou de la citation et de son auteur.
export function textesAjoutes(histoire: Histoire, pages: PageEcrite[]): Defaut[] {
  const roles = new Map(histoire.pages.map((p) => [p.numero, p.role]));
  return pages.flatMap((p) => {
    const role = roles.get(p.numero);
    const permis = motsPermis(histoire, role);
    const ajoutes = textesDeLaPage(p.html).filter((t) =>
      permis ? mots(t.texte).some((m) => !/^\d+$/.test(m) && !permis.has(m)) : /\p{L}/u.test(t.texte)
    );
    if (ajoutes.length === 0) return [];
    const extrait = ajoutes.map((t) => `« ${t.texte.slice(0, 60)} »`).join(", ");
    const regle =
      role === "une"
        ? "Sur la une, seuls le titre, le sous-titre, « P’tit News », le numéro et le mois sont permis"
        : role === "citation"
          ? "Sur la dernière page, seuls la citation et son auteur sont permis (pour un proverbe, aucun auteur ni le mot « proverbe »)"
          : "Sur une page de photos, seuls les légendes, prénoms, dates et le numéro de page sont permis";
    return [{
      page: p.numero,
      code: "texte-ajoute",
      gravite: "bloquant" as const,
      message: `Page ${p.numero} : texte de rédaction ajouté (${extrait}). ${regle} : retire-le.`,
    }];
  });
}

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
  const effectives = Array.from({ length: n }, (_, i) => parNumero.get(i + 1) ?? options.secours(i + 1));
  const { images, defauts } = await avecDocument(document, options.fournir, async (page, bloquees) => ({
    defauts: await controlerPages(page, attenduPour(options.histoire, options.textes), bloquees),
    images: await imagesDe(page, 1),
  }));
  const tous: Defaut[] = [...controlerHtml(document.corps), ...defauts, ...textesAjoutes(options.histoire, effectives)];
  for (const id of inconnues) {
    tous.push({ page: 0, code: "balise", gravite: "bloquant", message: `La balise de « ${id} » ne correspond à aucune photo du numéro.` });
  }
  return Array.from({ length: n }, (_, i) => ({
    page: effectives[i],
    image: images[i],
    defauts: tous.filter((d) => d.page === i + 1),
  }));
}
