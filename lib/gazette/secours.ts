import { HOTE } from "./moteur.ts";
import { echapper } from "./textes.ts";
import type { Histoire, PageHistoire } from "./histoire.ts";
import type { PageEcrite } from "./etape-pages.ts";

// Page de secours (choix C17) : sobre, écrite par le code, sans IA. Elle sert quand une page
// de l'IA manque ou reste en défaut après la relecture. Il y a toujours un numéro à imprimer.
// Toutes les mesures respectent la zone sûre, avec de la marge : texte à 18 mm au moins des bords.

type Couleurs = { fond: string; texte: string; accent: string };
type Theme = Pick<Histoire, "titre_une" | "citation" | "legendes_omises">;

export function pageDeSecours(page: PageHistoire, couleurs: Couleurs, theme?: Theme): PageEcrite {
  const { numero, photos, role } = page;
  // Plusieurs photos : une colonne jusqu’à 3 photos, 2 au-delà
  const colonnes = photos.length > 3 ? 2 : 1;
  const css = `&{background:${couleurs.fond};color:${couleurs.texte};font-family:"DM Sans",sans-serif}
.cadre{position:absolute;left:18mm;right:18mm;top:20mm;bottom:28mm;display:grid;grid-template-columns:repeat(${colonnes},1fr);grid-auto-rows:1fr;gap:6mm}
.bloc{min-height:0;display:flex;flex-direction:column;gap:2mm}
.bloc img{width:100%;flex:1;min-height:0;object-fit:contain;object-position:center bottom}
.leg{font-family:"Fraunces",serif;font-size:14pt;line-height:1.25}
.sig{font-family:"Caveat",cursive;font-size:17pt;color:${couleurs.accent}}
.titre{position:absolute;left:15mm;bottom:24mm;max-width:186mm;padding:4mm 6mm;background:${couleurs.fond};font-family:"Fraunces",serif;font-size:44pt;line-height:1.05;font-weight:600}
.une{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.citation{position:absolute;left:24mm;right:24mm;top:50%;transform:translateY(-50%);text-align:center}
.citation p{font-family:"Fraunces",serif;font-size:26pt;line-height:1.3}
.citation .auteur{margin-top:8mm;font-family:"Caveat",cursive;font-size:22pt;color:${couleurs.accent}}
.folio{position:absolute;bottom:19mm;left:0;right:0;text-align:center;font-size:12pt}`;

  const omises = theme?.legendes_omises ?? [];
  let contenu = "";
  if (role === "une" && photos.length > 0) {
    // La une : la photo en grand, le titre posé sur un bandeau lisible
    contenu = `<img class="une" src="${HOTE}/photo/${photos[0]}" alt="">${
      theme ? `<h1 class="titre">${echapper(theme.titre_une)}</h1>` : ""
    }`;
  } else if (photos.length > 0) {
    contenu = `<div class="cadre">${photos
      .map(
        (id) => `<figure class="bloc"><img src="${HOTE}/photo/${id}" alt="">${
          omises.includes(id) ? "" : `<figcaption><p class="leg">{{legende:${id}}}</p><p class="sig">{{prenom:${id}}}, {{date:${id}}}</p></figcaption>`
        }</figure>`
      )
      .join("")}</div>`;
  } else if (role === "citation" && theme?.citation.texte) {
    contenu = `<div class="citation"><p>« ${echapper(theme.citation.texte)} »</p>${
      theme.citation.auteur ? `<p class="auteur">${echapper(theme.citation.auteur)}</p>` : ""
    }</div>`;
  }
  const folio = role === "photos" ? `<p class="folio">${numero}</p>` : "";
  return { numero, css, html: `<section class="page">${contenu}${folio}</section>` };
}
