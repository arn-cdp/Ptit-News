import type Anthropic from "@anthropic-ai/sdk";
import sharp from "sharp";
import { CHARTE } from "./charte.ts";
import { demanderJson } from "./ia.ts";
import { HOTE } from "./moteur.ts";
import type { Histoire } from "./histoire.ts";
import type { Couleur } from "./couleurs.ts";

// Étape 4 (L4-09) : Claude écrit d'abord la feuille de style du numéro et une composition
// par page (pour que deux pages voisines ne se ressemblent pas), puis les pages elles-mêmes,
// par groupes de 2 à 4, chaque groupe dans sa propre requête (Vercel coupe à 300 s, choix C10).
// Les textes de la famille n'y apparaissent jamais en clair : seulement {{legende:p3}}…

export type PhotoMiseEnPage = { id: string; octets: Uint8Array; largeur: number; hauteur: number };
export type PageEcrite = { numero: number; css: string; html: string };
export type Style = { css: string; compositions: { numero: number; composition: string }[] };

export type EntreePages = {
  mois: string; // AAAA-MM
  numero: number;
  histoire: Histoire;
  palette: Couleur[];
  photos: PhotoMiseEnPage[];
  detourees: string[]; // photos dont le sujet détouré est disponible
  exemple: string; // numero-exemple.html : le niveau attendu, pas un modèle
};

const NOMS_MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const TAILLE_GROUPE = 3;

const SCHEMA_STYLE = {
  type: "object",
  additionalProperties: false,
  required: ["css", "compositions"],
  properties: {
    css: { type: "string", description: "La feuille de style commune du numéro." },
    compositions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["numero", "composition"],
        properties: { numero: { type: "integer" }, composition: { type: "string" } },
      },
    },
  },
} as const;

export const SCHEMA_PAGES = {
  type: "object",
  additionalProperties: false,
  required: ["pages"],
  properties: {
    pages: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["numero", "css", "html"],
        properties: {
          numero: { type: "integer" },
          css: { type: "string", description: "Le CSS propre à cette page, sans préfixe : le code l’enferme dans .pN { … }." },
          html: { type: "string", description: "Une seule <section class=\"page\">…</section>." },
        },
      },
    },
  },
} as const;

async function apercu(octets: Uint8Array, cote: number) {
  const image = await sharp(octets).rotate().resize(cote, cote, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 78 }).toBuffer();
  return { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: image.toString("base64") } };
}

// Le dossier commun à toutes les requêtes de l'étape : il est mis en cache chez Anthropic
// pour ne le payer qu'une fois en entier.
export async function dossier(e: EntreePages): Promise<Anthropic.ContentBlockParam[]> {
  const [annee, m] = e.mois.split("-").map(Number);
  const sujets = new Map(e.histoire.photos.map((p) => [p.id, p.sujet]));
  const blocs: Anthropic.ContentBlockParam[] = [
    {
      type: "text",
      text: `LE NUMÉRO
Magazine : P’tit News · numéro ${e.numero} · ${NOMS_MOIS[m - 1]} ${annee}.
Thème retenu : ${e.histoire.theme}${e.histoire.raison ? ` (${e.histoire.raison})` : ""}.

LE THÈME
- Titre de la une : ${e.histoire.titre_une}
- Sous-titre : ${e.histoire.sous_titre || "(aucun)"}
- Ambiance : ${e.histoire.ambiance}
- Petits décors en SVG : ${e.histoire.decor}
- Citation de la dernière page : « ${e.histoire.citation.texte} »${e.histoire.citation.auteur ? ` (${e.histoire.citation.auteur})` : " (proverbe)"}

LE PLAN DES PAGES (décidé par le code, à respecter)
${e.histoire.pages.map((p) => `- p.${p.numero} · ${p.role} · photos : ${p.photos.join(", ") || "aucune"}`).join("\n")}

LES COULEURS : celles du thème ${e.histoire.couleurs.join(" · ") || "(aucune)"} et celles tirées des photos
${e.palette.map((c) => `${c.hex} (${c.role})`).join(" · ")}

LES PHOTOS (adresses exactes)
${e.photos
  .map((p) => {
    const s = sujets.get(p.id);
    const det = e.detourees.includes(p.id) ? ` · sujet détouré : ${HOTE}/detoure/${p.id} (PNG transparent de mêmes proportions, à superposer exactement sur la photo, mêmes dimensions et même cadrage)` : "";
    return `- ${p.id} : ${HOTE}/photo/${p.id} · ${p.largeur}×${p.hauteur} px (${p.largeur >= p.hauteur ? "paysage" : "portrait"}) · centre du sujet x=${Math.round((s?.x ?? 0.5) * 100)} %, y=${Math.round((s?.y ?? 0.5) * 100)} %${det}`;
  })
  .join("\n")}

Les images suivent, dans l’ordre.`,
    },
  ];
  for (const p of e.photos) {
    blocs.push({ type: "text", text: p.id }, await apercu(p.octets, 768));
  }
  blocs.push({
    type: "text",
    text: `LE NIVEAU DE QUALITÉ ATTENDU
Voici un numéro d’exemple réalisé à la main. C’est le niveau de soin à atteindre (typographie, cadrage,
équilibre), PAS un modèle à recopier : ne reprends ni ses compositions, ni ses classes, ni ses couleurs.
Il raconte une histoire avec beaucoup de texte et une photo par page : toi, tu n’écris aucun texte de
rédaction et tu mets plusieurs photos par page. Il est en 210 × 297 mm sans fond perdu et recopie les
légendes en clair : toi, tu travailles en 216 × 303 mm et tu utilises les balises.
<exemple>
${e.exemple}
</exemple>`,
    cache_control: { type: "ephemeral" },
  });
  return blocs;
}

export const REGLES_TECHNIQUES = `RÈGLES TECHNIQUES (le code les vérifie)
- Le code fournit déjà : les polices Fraunces, DM Sans, Caveat ; *{box-sizing:border-box;margin:0} ;
  .page{width:216mm;height:303mm;position:relative;overflow:hidden} ; img{display:block}.
- Unités : mm pour les positions et dimensions, pt pour les tailles de texte.
- Zone sûre du texte : de 15 mm à 201 mm en largeur, de 15 mm à 288 mm en hauteur
  (3 mm coupés + 12 mm de marge). Le contrôle mesure les lettres elles-mêmes, qui débordent un peu
  de leur boîte : place tout texte, folio compris, à 17 mm au moins de chaque bord de la page.
  Les fonds et les photos pleine page vont de 0 à 216 × 303 mm.
- Aucun texte sous 12 pt. Légendes à 14 pt au moins.
- Pour cadrer une photo : object-fit:cover et object-position selon le centre du sujet indiqué.
  Ne coupe jamais le sujet ni un visage.
- Un sujet détouré se superpose exactement à sa photo : même boîte, même object-fit, même
  object-position. Le titre passe entre les deux (z-index).
- Chaque photo prévue sur la page apparaît une seule fois, avec son adresse exacte.
- Légende, prénom, date : écris seulement {{legende:p3}}, {{prenom:p3}}, {{date:p3}}, jamais
  le texte lui-même. Ne mets jamais ces balises dans un attribut ni dans le CSS.
- Aucun script, aucune adresse extérieure, aucun <link>, <meta>, <form>, <button>.
- SVG en ligne pour les petits décors du thème : formes simples et élégantes, dans les marges et
  les espaces libres, jamais sur une photo ni sur un texte, jamais de texte dans un SVG.
- Pages de photos : aucun texte en dehors des balises et du numéro de page.`;

// Les seuls textes de rédaction permis, mot pour mot, selon le rôle de la page
function textesPermis(e: EntreePages, p: EntreePages["histoire"]["pages"][number]) {
  const [annee, m] = e.mois.split("-").map(Number);
  if (p.role === "une") {
    return `
  Textes exacts : titre « ${e.histoire.titre_une} »${e.histoire.sous_titre ? `, sous-titre « ${e.histoire.sous_titre} »` : ""}, « P’tit News », « n°${e.numero} · ${NOMS_MOIS[m - 1]} ${annee} ». Rien d’autre. La légende de la photo de une n’est pas imprimée ici.`;
  }
  if (p.role === "citation") {
    const c = e.histoire.citation;
    return `
  Textes exacts : « ${c.texte} »${c.auteur ? ` et l’auteur « ${c.auteur} »` : " (proverbe : n’écris pas « proverbe » ni d’auteur)"}. Rien d’autre.`;
  }
  return "";
}

// Requête 1 : la feuille de style du numéro et la composition de chaque page
export async function composerStyle(e: EntreePages, commun?: Anthropic.ContentBlockParam[]) {
  const contenu = [
    ...(commun ?? (await dossier(e))),
    {
      type: "text" as const,
      text: `ÉTAPE 4A : LA FEUILLE DE STYLE ET LES COMPOSITIONS

${REGLES_TECHNIQUES}

1. Écris la feuille de style commune du numéro (css) : variables de couleur (:root), titre de la
   une, légende, signature manuscrite en Caveat (prénom et date), citation, folio, cadres de photo,
   et les petits décors du thème en SVG réutilisables si besoin. Pas de mise en page précise ici :
   elle viendra page par page.
2. Pour chacune des ${e.histoire.pages.length} pages, décris en 2 à 4 phrases sa composition : comment les
   photos sont rangées (grille, photo dominante, bande, tirages…) selon leur forme (portrait ou
   paysage), où vont leurs légendes, le fond, les petits décors. Deux pages voisines ne se
   ressemblent jamais. Respecte le rôle de chaque page du plan.`,
    },
  ];
  const { resultat, usage } = await demanderJson<Style>({
    etape: "style",
    system: CHARTE,
    contenu,
    schema: SCHEMA_STYLE,
    maxTokens: 24000,
    effort: "high",
  });
  const style: Style = {
    css: typeof resultat?.css === "string" ? resultat.css : "",
    compositions: Array.isArray(resultat?.compositions) ? resultat.compositions : [],
  };
  return { style, usage };
}

// Requête 2, 3… : un groupe de pages
export async function composerGroupe(e: EntreePages, style: Style, numeros: number[], commun?: Anthropic.ContentBlockParam[]) {
  const plan = e.histoire.pages.filter((p) => numeros.includes(p.numero));
  const compositions = new Map(style.compositions.map((c) => [c.numero, c.composition]));
  const contenu = [
    ...(commun ?? (await dossier(e))),
    {
      type: "text" as const,
      text: `ÉTAPE 4B : ÉCRIRE LES PAGES ${numeros.join(", ")}

${REGLES_TECHNIQUES}

LA FEUILLE DE STYLE COMMUNE (déjà écrite, utilise ses classes et ses variables)
<css>
${style.css}
</css>

TOUTES LES COMPOSITIONS DU NUMÉRO (pour savoir ce que font les voisines)
${style.compositions.map((c) => `p.${c.numero} : ${c.composition}`).join("\n")}

À ÉCRIRE MAINTENANT
${plan
  .map(
    (p) => `- Page ${p.numero} · ${p.role} · photos : ${p.photos.join(", ") || "aucune"}
  Intention : ${p.intention}${textesPermis(e, p)}
  Composition : ${compositions.get(p.numero) ?? "libre"}
  Légendes à imprimer : ${p.photos.filter((id) => !e.histoire.legendes_omises.includes(id)).map((id) => `{{legende:${id}}}`).join(", ") || "aucune"}`
  )
  .join("\n")}

Pour chaque page : html = une seule <section class="page">…</section> ; css = le CSS propre à
la page, SANS préfixe de page (le code l’enferme dans .pN { … } ; utilise & pour la section
elle-même, par exemple &{background:#…}). Chaque page est soignée comme une page de magazine
imprimé : photos grandes et bien rangées, lisible, habillée de petits décors du thème. Folio sur
chaque page sauf la une et la dernière.`,
    },
  ];
  const { resultat, usage } = await demanderJson<{ pages: PageEcrite[] }>({
    etape: `pages ${numeros.join("-")}`,
    system: CHARTE,
    contenu,
    schema: SCHEMA_PAGES,
    maxTokens: 40000,
    effort: "high",
  });
  const pages = (Array.isArray(resultat?.pages) ? resultat.pages : []).filter(
    (p) => numeros.includes(p.numero) && typeof p.html === "string"
  );
  return { pages, usage };
}

// Les groupes de pages : 3 par requête
export function groupes(nombreDePages: number) {
  const liste: number[][] = [];
  for (let n = 1; n <= nombreDePages; n += TAILLE_GROUPE) {
    liste.push(Array.from({ length: Math.min(TAILLE_GROUPE, nombreDePages - n + 1) }, (_, i) => n + i));
  }
  return liste;
}

// Remet chaque page en forme : une seule section, classe page pN, CSS enfermé dans .pN
export function assemblerPages(pages: PageEcrite[], nombreDePages: number, secours: (numero: number) => PageEcrite) {
  const parNumero = new Map(pages.map((p) => [p.numero, p]));
  const css: string[] = [];
  const corps: string[] = [];
  const pagesDeSecours: number[] = [];
  for (let n = 1; n <= nombreDePages; n++) {
    let page = parNumero.get(n);
    const debut = page?.html.search(/<section\b/i) ?? -1;
    const fin = page?.html.toLowerCase().lastIndexOf("</section>") ?? -1;
    if (!page || debut < 0 || fin < debut) {
      page = secours(n);
      pagesDeSecours.push(n);
    }
    let html = page.html.slice(page.html.search(/<section\b/i), page.html.toLowerCase().lastIndexOf("</section>") + 10);
    // Une seule section par page : les sections en trop deviennent des blocs
    html = html.replace(/<section\b/gi, (m, i) => (i === 0 ? m : "<div")).replace(/<\/section>(?!$)/gi, "</div>");
    html = html.replace(/^<section\b([^>]*)>/i, (_, attrs: string) => {
      const sansClasse = attrs.replace(/\sclass\s*=\s*("[^"]*"|'[^']*')/i, "");
      const classes = (attrs.match(/\sclass\s*=\s*["']([^"']*)["']/i)?.[1] ?? "").split(/\s+/).filter((c) => c && c !== "page" && !/^p\d+$/.test(c));
      return `<section class="page p${n} ${classes.join(" ")}"${sansClasse}>`;
    });
    corps.push(html);
    css.push(`.p${n}{${page.css}}`);
  }
  return { corps: corps.join("\n"), css: css.join("\n"), pagesDeSecours };
}
