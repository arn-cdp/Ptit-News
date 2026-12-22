import type { Page } from "puppeteer-core";
import type { Format } from "./moteur.ts";
import type { Textes } from "./textes.ts";

// Contrôles automatiques des pages (L4-04). Chaque défaut est une phrase claire,
// renvoyée telle quelle à l'IA pour qu'elle corrige sa page (étape 5).

export type Gravite = "bloquant" | "conseil";
export type Defaut = { page: number; code: string; gravite: Gravite; message: string };

export type Attendu = {
  format: Format;
  fondPerdu: number; // mm rognés sur chaque bord (3 pour l'imprimeur, 0 sinon)
  textes: Textes; // les photos du numéro et leurs textes
  pages?: number; // nombre de pages attendu
  photosParPage?: Record<number, string[]>; // le plan : quelles photos sur quelle page
  // Légendes que le plan (étape 1) a choisi d'imprimer. L'IA peut décider de ne pas
  // reprendre une légende, mais jamais de la modifier. Par défaut : aucune n'est exigée.
  legendesAttendues?: string[];
};

export const MARGE_TEXTE = 12; // mm entre le texte et le bord de la feuille coupée
export const TAILLE_MIN = 12; // pt, pour tout texte
export const TAILLE_LEGENDE = 14; // pt, conseillé pour les légendes

const ADRESSE_PERMISE = /^(https:\/\/gazette\.local\/(photo|detoure|dessin)\/[a-z0-9-]+|#[\w-]+|data:image\/(png|jpeg|webp|svg\+xml)[;,])/i;

// 1. Contrôle du HTML lui-même, avant le rendu : ni script, ni élément actif, ni adresse extérieure
export function controlerHtml(corps: string): Defaut[] {
  const defauts: Defaut[] = [];
  const sections = corps.split(/(?=<section\b)/i).filter((s) => /^<section\b/i.test(s));
  sections.forEach((html, i) => {
    const page = i + 1;
    const ajouter = (code: string, message: string) => defauts.push({ page, code, gravite: "bloquant", message });

    if (/<script\b/i.test(html)) ajouter("script", `Page ${page} : retire la balise <script>, aucun script n’est permis.`);
    const actif = html.match(/<(iframe|object|embed|link|meta|base|form|input|button|video|audio)\b/i);
    if (actif) ajouter("element-interdit", `Page ${page} : retire l’élément <${actif[1].toLowerCase()}>, il n’a rien à faire dans une page imprimée.`);
    if (/\son[a-z]+\s*=/i.test(html)) ajouter("evenement", `Page ${page} : retire les attributs « on… » (onload, onclick…), aucun script n’est permis.`);

    const adresses = [
      ...html.matchAll(/\s(?:src|href|xlink:href|poster|srcset)\s*=\s*["']?([^"'\s>]+)/gi),
      ...html.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi),
      ...html.matchAll(/@import\s+["']([^"']+)/gi),
    ].map((m) => m[1]);
    for (const adresse of new Set(adresses)) {
      if (!ADRESSE_PERMISE.test(adresse)) {
        ajouter("adresse", `Page ${page} : l’adresse « ${adresse.slice(0, 80)} » est interdite. Utilise seulement https://gazette.local/photo/…, /detoure/… ou /dessin/….`);
      }
    }
  });
  return defauts;
}

// Ce que renvoie l'inspection dans le navigateur
type Releve = {
  pages: {
    largeur: number;
    hauteur: number;
    photos: string[];
    photosCassees: string[];
    textes: { extrait: string; taille: number; horsZone: boolean; coupe: boolean }[];
    marques: { champ: string; id: string; texte: string; taille: number; cachee: boolean }[];
  }[];
};

// 2. Inspection des pages rendues (positions réelles, polices, recouvrements)
async function relever(page: Page, margePx: number): Promise<Releve> {
  return page.evaluate((marge: number) => {
    const doc = globalThis.document;
    const extraitDe = (t: string) => t.replace(/\s+/g, " ").trim().slice(0, 40);
    const dedans = (r: DOMRect, c: DOMRect, tol = 1) =>
      r.left >= c.left - tol && r.right <= c.right + tol && r.top >= c.top - tol && r.bottom <= c.bottom + tol;
    const idPhoto = (url: string) => url.match(/^https:\/\/gazette\.local\/photo\/([a-z0-9-]+)/i)?.[1];

    return {
      pages: [...doc.querySelectorAll<HTMLElement>("section.page")].map((section) => {
        section.scrollIntoView({ block: "start" });
        const P = section.getBoundingClientRect();
        const zone = new DOMRect(P.left + marge, P.top + marge, P.width - 2 * marge, P.height - 2 * marge);

        // Photos : balises <img> et images de fond
        const photos: string[] = [];
        const photosCassees: string[] = [];
        section.querySelectorAll("img").forEach((img) => {
          const id = idPhoto(img.src);
          if (!id) return;
          photos.push(id);
          if (!img.complete || img.naturalWidth === 0) photosCassees.push(id);
        });
        section.querySelectorAll<HTMLElement>("*").forEach((el) => {
          for (const m of getComputedStyle(el).backgroundImage.matchAll(/url\("?([^")]+)"?\)/g)) {
            const id = idPhoto(m[1]);
            if (id) photos.push(id);
          }
        });

        // Tous les morceaux de texte visibles
        const textes: Releve["pages"][number]["textes"] = [];
        const marcheur = doc.createTreeWalker(section, NodeFilter.SHOW_TEXT);
        for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
          const parent = n.parentElement;
          if (!parent || !n.textContent?.trim()) continue;
          const style = getComputedStyle(parent);
          if (style.display === "none" || style.visibility === "hidden") continue;
          const plage = doc.createRange();
          plage.selectNodeContents(n);
          const rects = [...plage.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
          if (rects.length === 0) continue;

          // Coupé : sort d'un parent qui masque ce qui dépasse
          let coupe = false;
          for (let a = parent; a && a !== section.parentElement; a = a.parentElement!) {
            const ov = getComputedStyle(a);
            if (/(hidden|clip|scroll|auto)/.test(ov.overflow + ov.overflowX + ov.overflowY) && a !== section) {
              const C = a.getBoundingClientRect();
              if (rects.some((r) => !dedans(r, C, 2))) coupe = true;
            }
          }
          if (/ellipsis/.test(style.textOverflow) || style.webkitLineClamp !== "none") {
            if (parent.scrollHeight > parent.clientHeight + 2) coupe = true;
          }
          textes.push({
            extrait: extraitDe(n.textContent),
            taille: parseFloat(style.fontSize) * 0.75, // px → pt
            horsZone: rects.some((r) => !dedans(r, zone, 0.5)),
            coupe,
          });
        }

        // Légendes, prénoms, dates : présents, lisibles, non recouverts
        const marques = [...section.querySelectorAll<HTMLElement>("[data-legende],[data-prenom],[data-date]")].map((el) => {
          const champ = el.dataset.legende ? "legende" : el.dataset.prenom ? "prenom" : "date";
          const id = el.dataset.legende ?? el.dataset.prenom ?? el.dataset.date ?? "";
          const style = getComputedStyle(el);
          let cachee = style.display === "none" || style.visibility === "hidden" || /rgba\(.*,\s*0\)$/.test(style.color);
          let opacite = 1;
          for (let a: HTMLElement | null = el; a; a = a.parentElement) opacite *= parseFloat(getComputedStyle(a).opacity);
          if (opacite < 0.6) cachee = true;
          const rects = [...el.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
          if (rects.length === 0) cachee = true;
          for (const r of rects.slice(0, 4)) {
            for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5]]) {
              const x = r.left + r.width * fx;
              const y = r.top + r.height * fy;
              if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
              const t = doc.elementFromPoint(x, y);
              if (t && !el.contains(t) && !t.contains(el)) cachee = true;
            }
          }
          return { champ, id, texte: el.textContent ?? "", taille: parseFloat(style.fontSize) * 0.75, cachee };
        });

        return { largeur: P.width, hauteur: P.height, photos, photosCassees, textes, marques };
      }),
    };
  }, margePx);
}

const PX_PAR_MM = 96 / 25.4;

export async function controlerPages(page: Page, attendu: Attendu, bloquees: string[] = []): Promise<Defaut[]> {
  const defauts: Defaut[] = [];
  const ajouter = (p: number, code: string, message: string, gravite: Gravite = "bloquant") =>
    defauts.push({ page: p, code, gravite, message });

  const releve = await relever(page, (attendu.fondPerdu + MARGE_TEXTE) * PX_PAR_MM);
  const ids = Object.keys(attendu.textes);

  if (attendu.pages !== undefined && releve.pages.length !== attendu.pages) {
    ajouter(0, "nombre-pages", `Le numéro doit avoir ${attendu.pages} pages <section class="page">, il en a ${releve.pages.length}.`);
  }
  for (const url of new Set(bloquees)) {
    ajouter(0, "adresse", `L’adresse « ${url.slice(0, 80)} » a été bloquée : utilise seulement les adresses https://gazette.local/ fournies.`);
  }

  const vues = new Map<string, number[]>(); // photo → pages où elle apparaît
  const legendes = new Map<string, number[]>();

  releve.pages.forEach((p, i) => {
    const n = i + 1;
    const lmm = p.largeur / PX_PAR_MM;
    const hmm = p.hauteur / PX_PAR_MM;
    if (Math.abs(lmm - attendu.format.largeur) > 1 || Math.abs(hmm - attendu.format.hauteur) > 1) {
      ajouter(n, "format", `Page ${n} : elle mesure ${lmm.toFixed(0)} × ${hmm.toFixed(0)} mm au lieu de ${attendu.format.largeur} × ${attendu.format.hauteur} mm. Ne change pas la taille de .page.`);
    }

    for (const id of new Set(p.photos)) {
      if (!ids.includes(id)) ajouter(n, "photo-inconnue", `Page ${n} : la photo « ${id} » n’existe pas dans ce numéro.`);
      vues.set(id, [...(vues.get(id) ?? []), ...p.photos.filter((x) => x === id).map(() => n)]);
    }
    for (const id of new Set(p.photosCassees)) ajouter(n, "photo-cassee", `Page ${n} : la photo ${id} ne s’affiche pas.`);
    for (const id of attendu.photosParPage?.[n] ?? []) {
      if (!p.photos.includes(id)) ajouter(n, "photo-prevue", `Page ${n} : la photo ${id} était prévue sur cette page et n’y est pas.`);
    }

    // Un seul défaut par type et par page, avec un exemple, pour rester lisible
    const petit = p.textes.find((t) => t.taille < TAILLE_MIN - 0.1);
    if (petit) ajouter(n, "texte-petit", `Page ${n} : le texte « ${petit.extrait} » fait ${petit.taille.toFixed(1)} pt. Aucun texte sous ${TAILLE_MIN} pt.`);
    const dehors = p.textes.find((t) => t.horsZone);
    if (dehors) ajouter(n, "hors-zone", `Page ${n} : le texte « ${dehors.extrait} » est à moins de ${MARGE_TEXTE} mm du bord de la feuille (fond perdu de ${attendu.fondPerdu} mm compris). Rapproche-le du centre.`);
    const coupe = p.textes.find((t) => t.coupe);
    if (coupe) ajouter(n, "texte-coupe", `Page ${n} : le texte « ${coupe.extrait} » est coupé ou déborde de son cadre. Agrandis le cadre ou réduis le texte.`);

    for (const m of p.marques) {
      const vrai = attendu.textes[m.id]?.[m.champ as "legende" | "prenom" | "date"];
      const nom = m.champ === "legende" ? "la légende" : m.champ === "prenom" ? "le prénom" : "la date";
      if (vrai === undefined || m.texte !== vrai) {
        ajouter(n, "texte-modifie", `Page ${n} : ${nom} de ${m.id} a été modifié. Utilise seulement la balise {{${m.champ}:${m.id}}}.`);
      }
      if (m.cachee) ajouter(n, "cachee", `Page ${n} : ${nom} de ${m.id} est cachée ou recouverte par un autre élément. Elle doit rester entièrement lisible.`);
      if (m.champ === "legende") {
        legendes.set(m.id, [...(legendes.get(m.id) ?? []), n]);
        if (m.taille >= TAILLE_MIN - 0.1 && m.taille < TAILLE_LEGENDE - 0.1) {
          ajouter(n, "legende-petite", `Page ${n} : la légende de ${m.id} fait ${m.taille.toFixed(1)} pt. Mets-la à ${TAILLE_LEGENDE} pt au moins.`, "conseil");
        }
      }
    }
  });

  // Chaque photo du numéro une fois, chaque légende une fois
  for (const id of ids) {
    const pages = vues.get(id) ?? [];
    if (pages.length === 0) ajouter(0, "photo-absente", `La photo ${id} n’apparaît dans aucune page. Chaque photo du mois doit être dans le numéro.`);
    if (pages.length > 1) ajouter(pages[1], "photo-double", `La photo ${id} apparaît ${pages.length} fois (pages ${pages.join(", ")}). Une seule fois par numéro.`);
  }
  for (const id of attendu.legendesAttendues ?? []) {
    const pages = legendes.get(id) ?? [];
    if (pages.length === 0) ajouter(0, "legende-absente", `La légende de ${id} manque. Écris {{legende:${id}}} près de la photo.`);
    if (pages.length > 1) ajouter(pages[1], "legende-double", `La légende de ${id} apparaît ${pages.length} fois. Une seule fois par numéro.`);
  }

  return defauts;
}

export const estBloquant = (d: Defaut) => d.gravite === "bloquant";
