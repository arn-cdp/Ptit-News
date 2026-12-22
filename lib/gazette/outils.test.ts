// Tests des couleurs et du jugement des détourages (L4-08), sans appel payant. Lancer : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyserMasque } from "./detourage.ts";
import { choisirPalette, clarte } from "./couleurs.ts";

const L = 40, H = 40;
function masque(dessin: (x: number, y: number) => boolean, valeur = 255) {
  const a = new Uint8Array(L * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) if (dessin(x, y)) a[y * L + x] = valeur;
  return a;
}
const disque = (cx: number, cy: number, r: number) => (x: number, y: number) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

test("un sujet net au milieu est accepté", () => {
  assert.equal(analyserMasque(masque(disque(20, 22, 12)), L, H).bon, true);
});

test("une miette isolée est retirée, le sujet est gardé", () => {
  const avecMiette = (x: number, y: number) => disque(20, 22, 12)(x, y) || (x === 37 && y === 3);
  const avis = analyserMasque(masque(avecMiette), L, H);
  assert.equal(avis.bon, true);
  assert.equal(avis.garder[3 * L + 37], 0);
  assert.equal(avis.garder[22 * L + 20], 1);
});

test("sujet absent → refusé", () => {
  const avis = analyserMasque(masque(disque(5, 5, 1)), L, H);
  assert.equal(avis.bon, false);
  assert.match(avis.raison, /absent/);
});

test("presque toute l’image gardée → refusé", () => {
  assert.match(analyserMasque(masque(() => true), L, H).raison, /toute l’image/);
});

test("sujet en miettes → refusé", () => {
  const miettes = (x: number, y: number) => x % 8 < 3 && y % 8 < 3;
  assert.match(analyserMasque(masque(miettes), L, H).raison, /morceaux/);
});

test("trou au milieu du sujet → refusé", () => {
  const anneau = (x: number, y: number) => disque(20, 20, 15)(x, y) && !disque(20, 20, 9)(x, y);
  assert.match(analyserMasque(masque(anneau), L, H).raison, /trou/);
});

test("bords flous → refusé", () => {
  assert.match(analyserMasque(masque(disque(20, 20, 12), 140), L, H).raison, /flous/);
});

test("palette : un fond clair, un texte foncé, 4 à 6 couleurs distinctes", () => {
  const palette = choisirPalette([
    { rgb: [230, 200, 60], poids: 900 },  // jaune ciré
    { rgb: [30, 60, 120], poids: 800 },   // bleu mer
    { rgb: [32, 62, 118], poids: 700 },   // presque le même bleu
    { rgb: [235, 230, 220], poids: 600 }, // sable clair
    { rgb: [40, 35, 30], poids: 500 },    // ardoise
    { rgb: [200, 40, 40], poids: 400 },   // rouge phare
    { rgb: [150, 190, 220], poids: 300 }, // ciel
  ]);
  assert.ok(palette.length >= 4 && palette.length <= 6);
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  assert.ok(clarte(rgb(palette.find((c) => c.role === "fond")!.hex)) > 0.8);
  assert.ok(clarte(rgb(palette.find((c) => c.role === "texte")!.hex)) < 0.2);
  assert.equal(new Set(palette.map((c) => c.hex)).size, palette.length);
  // les deux bleus presque identiques ne sont pas pris tous les deux
  assert.ok(!(palette.some((c) => c.hex === "#1e3c78") && palette.some((c) => c.hex === "#203e76")));
});

test("palette : photos ternes → une palette utilisable quand même", () => {
  const palette = choisirPalette([{ rgb: [120, 120, 120], poids: 10 }, { rgb: [200, 200, 200], poids: 5 }]);
  assert.ok(palette.length >= 3);
});
