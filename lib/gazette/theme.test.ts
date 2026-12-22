// Tests du thème et du plan des pages (étape 1), sans appel payant. Lancer : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { textesAjoutes } from "./rendu.ts";
import { courtSousTitre, planDesPages, planDuNumero, reparerAnalyse, themeChoisi } from "./theme.ts";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

test("le plan : la une seule, les photos dans l'ordre, la citation en dernier, multiple de 4", () => {
  for (const n of [3, 4, 7, 10, 13, 19, 30, 60]) {
    const liste = ids(n);
    const pages = planDesPages(liste, "p2");
    assert.equal(pages.length % 4, 0, `${n} photos`);
    assert.ok(pages.length >= 4 && pages.length <= 24);
    assert.deepEqual(pages[0].photos, ["p2"]);
    assert.equal(pages.at(-1)!.role, "citation");
    const interieur = pages.slice(1, -1);
    assert.ok(interieur.every((p) => p.role === "photos" && p.photos.length >= 1 && p.photos.length <= 3), `${n} photos`);
    assert.deepEqual(interieur.flatMap((p) => p.photos), liste.filter((id) => id !== "p2"));
  }
});

test("le moins de pages possible, 3 photos par page au plus : 7 photos en 4 pages, 10 en 8, 30 en 12", () => {
  assert.equal(planDesPages(ids(7), "p1").length, 4);
  assert.equal(planDesPages(ids(10), "p1").length, 8);
  assert.equal(planDesPages(ids(30), "p1").length, 12);
});

test("l'analyse est réparée : identifiants inconnus, liens trop faibles, critères manquants", () => {
  const brut = {
    liens: [
      { nom: "L’automne", photos: ["p1", "p3", "p99"], photo_une: "p3", titre_une: "Tout feu", couleurs: ["#C0552B", "rouge"], citation: { texte: "Il faut laisser tomber les feuilles.", auteur: "", genre: "citation" } },
      { nom: "Un seul indice", photos: ["p2"], photo_une: "p2" },
      { nom: "Inventé", photos: ["p98", "p99"] },
    ],
    criteres: { saison: { nom: "Octobre", photo_une: "p42" } },
    photos: [{ id: "p1", sujet: { x: 2, y: -1 } }],
  };
  const a = reparerAnalyse(brut, ids(4));
  assert.equal(a.liens.length, 1);
  assert.deepEqual(a.liens[0].photos, ["p1", "p3"]);
  assert.deepEqual(a.liens[0].couleurs, ["#c0552b"]);
  assert.equal(a.liens[0].citation.genre, "proverbe"); // une citation sans auteur devient un proverbe
  assert.equal(a.criteres.saison.photo_une, "p1");
  assert.equal(a.criteres.classique.nom, "Album de famille classique");
  assert.deepEqual(a.photos[0].sujet, { x: 1, y: 0 });
  assert.equal(a.photos.length, 4);
});

test("le sous-titre garde 8 mots au plus, et le choix donne le bon thème", () => {
  assert.equal(courtSousTitre("un deux trois quatre cinq six sept huit neuf dix"), "un deux trois quatre cinq six sept huit");
  const a = reparerAnalyse({ liens: [{ nom: "Mer", photos: ["p1", "p2"], detourer: true, photo_une: "p2" }] }, ids(5));
  const theme = themeChoisi(a, { type: "lien", index: 0 })!;
  const plan = planDuNumero(a, theme, ids(5));
  assert.equal(plan.theme, "Mer");
  assert.deepEqual(plan.photos_a_detourer, ["p2"]);
  assert.equal(themeChoisi(a, { type: "lien", index: 2 }), null);
  assert.equal(themeChoisi(a, { type: "critere", cle: "couleurs" })!.nom, "Les couleurs des photos");
});

test("les textes ajoutés sont repérés sur la une, les pages de photos et la citation", () => {
  const a = reparerAnalyse({ criteres: { saison: { nom: "Automne", titre_une: "Vive l’automne !", sous_titre: "Feuilles et pluie", photo_une: "p1", citation: { texte: "Après la pluie, le beau temps.", genre: "proverbe" } } } }, ids(4));
  const plan = planDuNumero(a, themeChoisi(a, { type: "critere", cle: "saison" })!, ids(4));
  const page = (numero: number, corps: string) => ({ numero, css: "", html: `<section class="page">${corps}</section>` });
  const propres = [
    page(1, "<h1>Vive l’automne !</h1><p>Feuilles et pluie</p><p>P’tit News</p><p>n°3 · octobre 2026</p>"),
    page(2, "<figure><figcaption>{{legende:p2}}</figcaption></figure><p class=\"folio\">2</p>"),
    page(4, "<blockquote>« Après la pluie, le beau temps. »</blockquote>"),
  ];
  assert.deepEqual(textesAjoutes(plan, propres), []);
  const fautives = [
    page(1, "<h1>Vive l’automne !</h1><p>Un mois inoubliable</p>"),
    page(2, "<p>Quelle belle journée</p><p class=\"folio\">2</p>"),
    page(4, "<blockquote>« Après la pluie, le beau temps. »</blockquote><p>Proverbe</p>"),
  ];
  assert.deepEqual(textesAjoutes(plan, fautives).map((d) => d.page), [1, 2, 4]);
});
