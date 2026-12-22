// Tests de l'assemblage des pages écrites par l'IA (L4-09), sans appel payant. Lancer : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { assemblerPages, groupes } from "./etape-pages.ts";
import { pageDeSecours } from "./secours.ts";

const couleurs = { fond: "#f6f0e6", texte: "#262018", accent: "#c0392b" };
const secours = (n: number) => pageDeSecours({ numero: n, role: "photos", photos: [`p${n}`], intention: "" }, couleurs);

test("les pages sont écrites par groupes de 3", () => {
  assert.deepEqual(groupes(8), [[1, 2, 3], [4, 5, 6], [7, 8]]);
  assert.equal(groupes(12).length, 4);
});

test("chaque page devient une seule section .page.pN, son CSS est enfermé dans .pN", () => {
  const { corps, css, pagesDeSecours } = assemblerPages(
    [
      { numero: 1, css: "&{background:red} h1{font-size:60pt}", html: "texte avant <section class=\"page une p7\"><h1>Titre</h1><section>bloc</section></section> après" },
      { numero: 2, css: "", html: "<section><p>Deux</p></section>" },
    ],
    2,
    secours
  );
  assert.deepEqual(pagesDeSecours, []);
  assert.equal((corps.match(/<section\b/g) ?? []).length, 2);
  assert.match(corps, /<section class="page p1 une">/);
  assert.match(corps, /<section class="page p2 ">/);
  assert.ok(!corps.includes("texte avant") && !corps.includes("après"));
  assert.match(css, /^\.p1\{&\{background:red\} h1\{font-size:60pt\}\}/);
});

test("une page manquante ou sans section est remplacée par la page de secours", () => {
  const { corps, pagesDeSecours } = assemblerPages([{ numero: 1, css: "", html: "<div>pas de section</div>" }], 2, secours);
  assert.deepEqual(pagesDeSecours, [1, 2]);
  assert.match(corps, /\{\{legende:p1\}\}/);
  assert.match(corps, /https:\/\/gazette\.local\/photo\/p2/);
});

test("la page de secours de citation reprend la citation, échappée", () => {
  const theme = { titre_une: "Automne", legendes_omises: [], citation: { texte: "Petit à petit, l’oiseau fait <son> nid.", auteur: "", genre: "proverbe" as const } };
  const page = pageDeSecours({ numero: 4, role: "citation", photos: [], intention: "" }, couleurs, theme);
  assert.match(page.html, /l’oiseau fait &lt;son&gt; nid/);
  assert.ok(!page.html.includes("folio"));
});
