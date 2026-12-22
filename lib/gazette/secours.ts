import { HOTE } from "./moteur.ts";
import type { PageHistoire } from "./histoire.ts";
import type { PageEcrite } from "./etape-pages.ts";

// Page de secours (choix C17) : sobre, écrite par le code, sans IA. Elle sert quand une page
// de l'IA manque ou reste en défaut après la relecture. Il y a toujours un numéro à imprimer.
// Toutes les mesures respectent la zone sûre, avec de la marge : texte à 18 mm au moins des bords.

export function pageDeSecours(page: PageHistoire, couleurs: { fond: string; texte: string; accent: string }, legendes: boolean = true): PageEcrite {
  const { numero, photos, dessins } = page;
  const css = `&{background:${couleurs.fond};color:${couleurs.texte};font-family:"DM Sans",sans-serif}
.cadre{position:absolute;left:18mm;right:18mm;top:20mm;bottom:28mm;display:flex;flex-direction:column;gap:7mm}
.bloc{flex:1;min-height:0;display:flex;flex-direction:column;gap:3mm}
.bloc img{width:100%;flex:1;min-height:0;object-fit:contain;object-position:center}
.leg{font-family:"Fraunces",serif;font-size:15pt;line-height:1.3}
.sig{font-family:"Caveat",cursive;font-size:20pt;color:${couleurs.accent}}
.dessin{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.folio{position:absolute;bottom:19mm;left:0;right:0;text-align:center;font-size:12pt}`;

  let contenu: string;
  if (photos.length > 0) {
    contenu = `<div class="cadre">${photos
      .map(
        (id) => `<figure class="bloc"><img src="${HOTE}/photo/${id}" alt="">${
          legendes ? `<figcaption><p class="leg">{{legende:${id}}}</p><p class="sig">{{prenom:${id}}}, {{date:${id}}}</p></figcaption>` : ""
        }</figure>`
      )
      .join("")}</div>`;
  } else if (dessins.length > 0) {
    contenu = `<img class="dessin" src="${HOTE}/dessin/${dessins[0]}" alt="">`;
  } else {
    contenu = "";
  }
  const folio = photos.length > 0 || dessins.length === 0 ? `<p class="folio">${numero}</p>` : "";
  return { numero, css, html: `<section class="page">${contenu}${folio}</section>` };
}
