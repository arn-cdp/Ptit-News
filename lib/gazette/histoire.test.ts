// Tests de la réparation du plan (L4-06), sans appel à l'IA. Lancer : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { reparerHistoire } from "./histoire.ts";

const ids = ["p1", "p2", "p3", "p4", "p5", "p6"];
const base = {
  histoire_trouvee: true,
  fil: "Une semaine à la mer.",
  titre_une: "La mer en novembre",
  sous_titre: "Cerf-volant, crêpes et phare",
  ambiance: "Lumière d’automne",
  style_dessins: "gouache, soft paper texture",
  dessins: [{ id: "x", description: "a lighthouse at dusk", format: "portrait" }],
  photo_une: "p3",
  photos_a_detourer: ["p3"],
  legendes_omises: [],
  photos: [{ id: "p3", sujet: { x: 0.4, y: 2 } }],
  pages: [
    { numero: 1, role: "une", photos: ["p3"], dessins: [], intention: "Une" },
    { numero: 2, role: "départ", photos: ["p1", "p2"], dessins: ["x"], intention: "Le départ" },
    { numero: 3, role: "plage", photos: ["p4", "p4", "p9"], dessins: [], intention: "La plage" },
  ],
};
const toutes = (h: { pages: { photos: string[] }[] }) => h.pages.flatMap((p) => p.photos);

test("chaque photo une seule fois, les oubliées sont ajoutées", () => {
  const { histoire, corrections } = reparerHistoire(base, ids);
  assert.deepEqual([...toutes(histoire)].sort(), ids);
  assert.ok(corrections.some((c) => c.includes("oubliée")));
});

test("nombre de pages multiple de 4, entre 8 et 24", () => {
  const { histoire } = reparerHistoire(base, ids);
  assert.equal(histoire.pages.length, 8);
  assert.deepEqual(histoire.pages.map((p) => p.numero), [1, 2, 3, 4, 5, 6, 7, 8]);
  const grand = reparerHistoire({ ...base, pages: Array.from({ length: 30 }, (_, i) => ({ ...base.pages[0], photos: [ids[i]].filter(Boolean) })) }, ids);
  assert.equal(grand.histoire.pages.length, 24);
});

test("la photo de une est sur la page 1, une photo inconnue est retirée", () => {
  const { histoire } = reparerHistoire({ ...base, photo_une: "p99" }, ids);
  assert.equal(histoire.photo_une, "p1");
  assert.equal(histoire.pages[0].photos[0], "p1");
  assert.ok(!toutes(histoire).includes("p9"));
});

test("dessins renumérotés et références suivies", () => {
  const { histoire } = reparerHistoire(base, ids);
  assert.deepEqual(histoire.dessins.map((d) => d.id), ["d1"]);
  assert.deepEqual(histoire.pages[1].dessins, ["d1"]);
});

test("sans histoire, les photos suivent l’ordre des dates", () => {
  const melange = { ...base, histoire_trouvee: false, photo_une: "p5", pages: [
    { numero: 1, role: "une", photos: ["p5"], dessins: [], intention: "" },
    { numero: 2, role: "a", photos: ["p6", "p2"], dessins: [], intention: "" },
    { numero: 3, role: "b", photos: ["p4", "p1", "p3"], dessins: [], intention: "" },
  ] };
  const { histoire } = reparerHistoire(melange, ids);
  assert.deepEqual(histoire.pages[0].photos, ["p5"]);
  assert.deepEqual(toutes(histoire).slice(1), ["p1", "p2", "p3", "p4", "p6"]);
});

test("sujets bornés entre 0 et 1, centre par défaut", () => {
  const { histoire } = reparerHistoire(base, ids);
  assert.deepEqual(histoire.photos.find((p) => p.id === "p3")!.sujet, { x: 0.4, y: 1 });
  assert.deepEqual(histoire.photos.find((p) => p.id === "p1")!.sujet, { x: 0.5, y: 0.5 });
});

test("réponse vide ou absurde : un plan utilisable quand même", () => {
  const { histoire } = reparerHistoire("n’importe quoi", ids);
  assert.equal(histoire.pages.length, 8);
  assert.deepEqual([...toutes(histoire)].sort(), ids);
});
