import { readFile } from "node:fs/promises";
import path from "node:path";
import chromium from "@sparticuz/chromium";
import puppeteer, { type Browser, type Page } from "puppeteer-core";

// Moteur de la gazette (L4-03) : HTML en entrée, PDF et images des pages en sortie.
// Sécurité (choix C9) : JavaScript coupé, réseau coupé. Les seules adresses servies
// sont https://gazette.local/… (photos, sujets détourés, dessins, polices),
// fournies par le code. Tout le reste est bloqué et noté.

export const HOTE = "https://gazette.local";

// Format d'une page, en millimètres
export type Format = { largeur: number; hauteur: number };
export const FORMAT_IMPRIMEUR: Format = { largeur: 216, hauteur: 303 }; // A4 + 3 mm de fond perdu (C11)

// Ce que le moteur sait servir : photo/p3, detoure/p3, dessin/d1
export type Genre = "photo" | "detoure" | "dessin";
export type Ressource = { octets: Uint8Array; type: string };
export type FournirRessource = (genre: Genre, id: string) => Promise<Ressource | null>;

export type Document = {
  css: string; // la feuille de style du numéro
  corps: string; // les <section class="page">…</section>
  format?: Format;
  rogne?: number; // mm coupés sur chaque bord à l'export (version écran : A4 sans fond perdu)
};

// Polices incluses dans la fonction (voir outputFileTracingIncludes dans next.config.ts).
// Fraunces et DM Sans en fichiers fixes, une graisse par fichier : Chromium les inclut alors
// telles quelles dans le PDF (les polices variables y deviennent des « Type 3 », mal acceptées
// par certains imprimeurs).
const GRAISSES = [100, 200, 300, 400, 500, 600, 700, 800, 900];
const FAMILLES = [
  { nom: "Fraunces", paquet: "@fontsource/fraunces/files/fraunces", fichier: "fraunces", graisses: GRAISSES, italique: true },
  { nom: "DM Sans", paquet: "@fontsource/dm-sans/files/dm-sans", fichier: "dm-sans", graisses: GRAISSES, italique: true },
  { nom: "Caveat", paquet: "@fontsource/caveat/files/caveat", fichier: "caveat", graisses: [400, 500, 600, 700], italique: false },
];
const POLICES: Record<string, string> = {};
const regles: string[] = [];
for (const f of FAMILLES) {
  for (const style of f.italique ? ["normal", "italic"] : ["normal"]) {
    for (const g of f.graisses) {
      const nom = `${f.fichier}-${g}-${style}.woff2`;
      POLICES[nom] = `${f.paquet}-latin-${g}-${style}.woff2`;
      regles.push(`@font-face{font-family:"${f.nom}";src:url(${HOTE}/police/${nom}) format("woff2");font-weight:${g};font-style:${style}}`);
    }
  }
}
const CSS_POLICES = regles.join("\n");

const PX_PAR_MM = 96 / 25.4;

// Le document complet : polices, format de page, puis le style et les pages du numéro
export function assembler({ css, corps, format = FORMAT_IMPRIMEUR, rogne = 0 }: Document) {
  // Version rognée : chaque page est posée dans une feuille plus petite, décalée du fond perdu
  const feuille = rogne
    ? `.feuille{width:${format.largeur - 2 * rogne}mm;height:${format.hauteur - 2 * rogne}mm;overflow:hidden;position:relative;break-after:page}
.feuille>.page{position:absolute;left:-${rogne}mm;top:-${rogne}mm;break-after:auto}`
    : "";
  if (rogne) corps = corps.replace(/<section class="page /g, '<div class="feuille"><section class="page ').replace(/<\/section>/g, "</section></div>");
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${CSS_POLICES}
@page{size:${format.largeur - 2 * rogne}mm ${format.hauteur - 2 * rogne}mm;margin:0}
*{box-sizing:border-box;margin:0}
html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:${format.largeur}mm;height:${format.hauteur}mm;position:relative;overflow:hidden;break-after:page}
img{display:block}
${feuille}
</style><style>${css}</style></head><body>${corps}</body></html>`;
}

// Chromium : celui de @sparticuz/chromium sur Vercel (Linux),
// en développement, celui indiqué par CHROMIUM_LOCAL dans .env.local (sinon Edge ou Chrome).
async function lancer(): Promise<Browser> {
  if (process.platform === "linux") {
    return puppeteer.launch({
      args: await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
      executablePath: await chromium.executablePath(),
      headless: "shell",
    });
  }
  const local =
    process.env.CHROMIUM_LOCAL ??
    (process.platform === "win32"
      ? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
      : "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");
  return puppeteer.launch({ executablePath: local, headless: /headless[-_]shell/.test(local) ? "shell" : true });
}

async function lirePolice(nom: string): Promise<Uint8Array | null> {
  const fichier = POLICES[nom];
  if (!fichier) return null;
  return readFile(path.join(process.cwd(), "node_modules", fichier));
}

const MOTIF = /^https:\/\/gazette\.local\/(photo|detoure|dessin|police)\/([a-z0-9][a-z0-9.-]{0,40})$/;

// Ouvre le document dans un navigateur isolé, appelle travail(page), puis ferme
// toujours le navigateur, même en cas d'erreur.
export async function avecDocument<T>(
  document: Document,
  fournir: FournirRessource,
  travail: (page: Page, bloquees: string[]) => Promise<T>
): Promise<T> {
  const format = document.format ?? FORMAT_IMPRIMEUR;
  const navigateur = await lancer();
  try {
    const page = await navigateur.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    const bloquees: string[] = [];

    page.on("request", (requete) => {
      const url = requete.url();
      if (url.startsWith("data:") || url === "about:blank") return void requete.continue();
      const m = url.match(MOTIF);
      if (!m) {
        bloquees.push(url);
        return void requete.abort("blockedbyclient");
      }
      const [, genre, id] = m;
      const reponse =
        genre === "police"
          ? lirePolice(id).then((o) => (o ? { octets: o, type: "font/woff2" } : null))
          : fournir(genre as Genre, id);
      reponse
        .then((r) =>
          r
            ? requete.respond({
                status: 200,
                contentType: r.type,
                // Chromium exige cet en-tête pour une police venant d'une autre adresse que la page
                headers: { "Access-Control-Allow-Origin": "*" },
                body: Buffer.from(r.octets),
              })
            : (bloquees.push(url), requete.respond({ status: 404, body: "" }))
        )
        .catch(() => requete.respond({ status: 404, body: "" }));
    });

    await page.setViewport({
      width: Math.round(format.largeur * PX_PAR_MM),
      height: Math.round(format.hauteur * PX_PAR_MM),
    });
    await page.setContent(assembler(document), { waitUntil: "load", timeout: 60_000 });
    await page.evaluate(() => globalThis.document.fonts.ready.then(() => true));
    return await travail(page, bloquees);
  } finally {
    await navigateur.close().catch(() => {});
  }
}

// Le PDF du document (pages au format CSS, fonds imprimés)
export async function pdfDe(page: Page): Promise<Uint8Array> {
  return page.pdf({ preferCSSPageSize: true, printBackground: true, timeout: 120_000 });
}

// Une image JPEG par page, pour l'aperçu dans l'appli et la relecture par l'IA
export async function imagesDe(page: Page, echelle = 1): Promise<Uint8Array[]> {
  const vue = page.viewport();
  if (vue && echelle !== 1) await page.setViewport({ ...vue, deviceScaleFactor: echelle });
  const images: Uint8Array[] = [];
  for (const section of await page.$$("section.page")) {
    images.push(await section.screenshot({ type: "jpeg", quality: 82 }));
  }
  return images;
}

// Raccourci : rendre un document en PDF et en images
export async function rendre(document: Document, fournir: FournirRessource, options = { images: true }) {
  return avecDocument(document, fournir, async (page, bloquees) => ({
    pdf: await pdfDe(page),
    images: options.images ? await imagesDe(page) : [],
    bloquees: [...bloquees],
  }));
}
