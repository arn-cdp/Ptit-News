// Tests de la relecture (L4-10), sans appel payant. Lancer : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { meilleures, note, pagesARelire, requetesDeRelecture, type PageRendue } from "./etape-relecture.ts";
import type { Defaut } from "./controles.ts";

const bloquant: Defaut = { page: 1, code: "hors-zone", gravite: "bloquant", message: "trop près du bord" };
const conseil: Defaut = { page: 1, code: "legende-petite", gravite: "conseil", message: "légende à 13 pt" };
const version = (numero: number, html: string, defauts: Defaut[]): PageRendue => ({
  page: { numero, css: "", html },
  image: new Uint8Array(),
  defauts,
});

test("un défaut bloquant pèse plus que tous les conseils", () => {
  assert.ok(note([bloquant]) > note([conseil, conseil, conseil]));
});

test("au tour 1 toutes les pages sont relues, au tour 2 seulement celles encore bloquées", () => {
  const rendues = [version(1, "a", [bloquant]), version(2, "b", [conseil]), version(3, "c", [])];
  assert.deepEqual(pagesARelire(rendues, 1), [1, 2, 3]);
  assert.deepEqual(pagesARelire(rendues, 2), [1]);
});

test("on garde la meilleure version, la plus récente à égalité", () => {
  const versions = new Map([
    [1, [version(1, "originale", [bloquant]), version(1, "corrigée", []), version(1, "pire", [bloquant, bloquant])]],
    [2, [version(2, "originale", []), version(2, "corrigée", [])]],
  ]);
  const choix = meilleures(versions);
  assert.equal(choix.get(1)!.page.html, "corrigée");
  assert.equal(choix.get(2)!.page.html, "corrigée");
});

test("la relecture part par requêtes de 4 pages au plus", () => {
  assert.deepEqual(requetesDeRelecture([1, 2, 3, 4, 5, 6, 7, 8, 9]), [[1, 2, 3, 4], [5, 6, 7, 8], [9]]);
});
