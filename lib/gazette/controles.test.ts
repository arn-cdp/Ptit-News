// Tests des contrôles automatiques (L4-04) : des pages volontairement ratées
// doivent chacune déclencher le bon défaut. Lancer : npm test
// (en local, CHROMIUM_LOCAL doit indiquer un Chromium, voir .env.example)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { avecDocument, FORMAT_IMPRIMEUR, HOTE, type FournirRessource } from "./moteur.ts";
import { controlerHtml, controlerPages, estBloquant, type Defaut } from "./controles.ts";
import { remplacerBalises, type Textes } from "./textes.ts";

const PHOTOS = path.join(process.cwd(), "docs", "ref_gazette", "photos");
const fichiers: Record<string, string> = { p1: "chien.jpg", p2: "tarte.jpg" };
const fournir: FournirRessource = async (genre, id) =>
  genre === "photo" && fichiers[id]
    ? { octets: await readFile(path.join(PHOTOS, fichiers[id])), type: "image/jpeg" }
    : null;

const textes: Textes = {
  p1: { legende: "Pepper & la <neige> !", prenom: "Lucas", date: "12 décembre" },
  p2: { legende: "La tarte n’a pas fait long feu.", prenom: "Thomas", date: "13 décembre" },
};

const css = `
.ph{position:absolute;left:0;top:0;width:216mm;height:200mm;object-fit:cover}
.leg{position:absolute;left:20mm;top:215mm;width:170mm;font:500 18pt "Fraunces"}
h2{position:absolute;left:20mm;top:250mm;font:700 40pt "Fraunces"}`;

const page1 = `<section class="page"><img class="ph" src="${HOTE}/photo/p1"><p class="leg">{{legende:p1}}</p><h2>Neige</h2></section>`;
const page2 = `<section class="page"><img class="ph" src="${HOTE}/photo/p2"><p class="leg">{{legende:p2}} — {{prenom:p2}}, {{date:p2}}</p></section>`;

// Rend les pages et renvoie tous les défauts (HTML + pages rendues)
async function defautsDe(corpsIA: string, cssIA = css, legendesAttendues?: string[]): Promise<Defaut[]> {
  const { html, inconnues } = remplacerBalises(corpsIA, textes);
  assert.deepEqual(inconnues, []);
  const statiques = controlerHtml(corpsIA);
  const rendus = await avecDocument({ css: cssIA, corps: html }, fournir, (page, bloquees) =>
    controlerPages(page, { format: FORMAT_IMPRIMEUR, fondPerdu: 3, textes, legendesAttendues }, bloquees)
  );
  return [...statiques, ...rendus];
}
const codes = (d: Defaut[]) => [...new Set(d.filter(estBloquant).map((x) => x.code))].sort();

test("une page correcte ne déclenche aucun défaut bloquant", async () => {
  assert.deepEqual(codes(await defautsDe(page1 + page2)), []);
});

test("photo oubliée → photo absente", async () => {
  assert.deepEqual(codes(await defautsDe(page1)), ["photo-absente"]);
});

test("légende prévue par le plan mais oubliée → légende absente", async () => {
  const sansLegende = page2.replace("{{legende:p2}} — ", "");
  assert.deepEqual(codes(await defautsDe(page1 + sansLegende, css, ["p1", "p2"])), ["legende-absente"]);
  // Sans exigence du plan, l'IA peut choisir de ne pas reprendre la légende
  assert.deepEqual(codes(await defautsDe(page1 + sansLegende)), []);
});

test("photo deux fois → photo en double", async () => {
  const d = await defautsDe(page1 + page2 + `<section class="page"><img class="ph" src="${HOTE}/photo/p1"></section>`);
  assert.deepEqual(codes(d), ["photo-double"]);
});

test("texte trop petit", async () => {
  const d = await defautsDe(page1 + page2.replace('class="leg"', 'class="leg" style="font-size:9pt"'));
  assert.deepEqual(codes(d), ["texte-petit"]);
});

test("légende entre 12 et 14 pt → simple conseil", async () => {
  const d = await defautsDe(page1 + page2.replace('class="leg"', 'class="leg" style="font-size:12.5pt"'));
  assert.deepEqual(codes(d), []);
  assert.ok(d.some((x) => x.code === "legende-petite" && x.gravite === "conseil"));
});

test("texte trop près du bord", async () => {
  const d = await defautsDe(page1 + page2.replace('class="leg"', 'class="leg" style="left:6mm"'));
  assert.deepEqual(codes(d), ["hors-zone"]);
});

test("texte coupé par son cadre", async () => {
  const boite = `<div style="position:absolute;left:30mm;top:260mm;width:60mm;height:8mm;overflow:hidden;font:14pt 'DM Sans'">Une phrase bien trop longue pour tenir dans un cadre aussi petit que celui-ci.</div>`;
  const d = await defautsDe(page1.replace("</section>", boite + "</section>") + page2);
  assert.deepEqual(codes(d), ["texte-coupe"]);
});

test("légende recouverte par une photo", async () => {
  const d = await defautsDe(page1 + page2.replace('class="ph"', 'class="ph" style="height:260mm;z-index:2;position:absolute"'));
  assert.ok(codes(d).includes("cachee"));
});

test("adresse extérieure → refusée et bloquée", async () => {
  const d = await defautsDe(page1 + page2.replace("</section>", `<img src="https://exemple.com/x.png"></section>`));
  assert.deepEqual(codes(d), ["adresse"]);
  assert.ok(d.some((x) => x.page === 0 && x.message.includes("bloquée")));
});

test("script → refusé, et il ne s'exécute pas", async () => {
  const d = await defautsDe(page1 + page2.replace("</section>", `<script>document.body.innerHTML=''</script></section>`));
  assert.deepEqual(codes(d), ["script"]);
});

test("l'IA ne peut pas écrire une fausse légende", async () => {
  const faux = page1.replace("{{legende:p1}}", `<span data-legende="p1">Mamie est tombée dans la neige</span>`);
  const d = await defautsDe(faux + page2, css, ["p1", "p2"]);
  assert.deepEqual(codes(d), ["legende-absente"]); // la fausse légende ne compte pas comme une légende
});

test("une légende contenant du HTML reste du texte", () => {
  const { html } = remplacerBalises("<p>{{legende:p1}}</p>", textes);
  assert.equal(html, '<p><span data-legende="p1">Pepper &amp; la &lt;neige&gt; !</span></p>');
});
