// Tests de l'enchaînement des étapes (L4-11), sans appel payant. Lancer : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { estCompositeur, etapeDe, familleAutorisee } from "./etapes.ts";

test("l'étape à reprendre se lit dans ce qui est enregistré", () => {
  assert.equal(etapeDe({ etape: "histoire", pages: null }), "histoire");
  assert.equal(etapeDe({ etape: "histoire", pages: null, histoire: { analyse: {} } }), "choix");
  assert.equal(etapeDe({ etape: "pages", pages: { version: 0, refaites: 0 } }), "style");
  assert.equal(etapeDe({ etape: "pages", pages: { style: { css: "", compositions: [] }, version: 0, refaites: 0 } }), "groupes");
  assert.equal(etapeDe({ etape: "relecture", pages: { ecrites: [], version: 0, refaites: 0 } }), "relecture");
  assert.equal(etapeDe({ etape: "relecture", pages: { finales: [], version: 0, refaites: 0 } }), "apercu");
  assert.equal(etapeDe({ etape: "fini", pages: null }), "fini");
});

test("seules les familles de la liste peuvent composer avec l'IA", () => {
  const avant = process.env.GAZETTE_IA_FAMILLES;
  process.env.GAZETTE_IA_FAMILLES = " aaa , bbb,";
  assert.equal(familleAutorisee("aaa"), true);
  assert.equal(familleAutorisee("bbb"), true);
  assert.equal(familleAutorisee("ccc"), false);
  assert.equal(familleAutorisee(""), false);
  process.env.GAZETTE_IA_FAMILLES = "";
  assert.equal(familleAutorisee("aaa"), false);
  process.env.GAZETTE_IA_FAMILLES = "*";
  assert.equal(familleAutorisee("zzz"), true);
  assert.equal(familleAutorisee(""), false);
  process.env.GAZETTE_IA_FAMILLES = avant;
});

test("seuls les comptes de la liste composent la gazette", () => {
  const avant = process.env.GAZETTE_IA_COMPOSITEURS;
  process.env.GAZETTE_IA_COMPOSITEURS = "uid-admin";
  assert.equal(estCompositeur("uid-admin"), true);
  assert.equal(estCompositeur("uid-gestionnaire"), false);
  assert.equal(estCompositeur(undefined), false);
  process.env.GAZETTE_IA_COMPOSITEURS = "";
  assert.equal(estCompositeur("uid-admin"), false);
  if (avant === undefined) delete process.env.GAZETTE_IA_COMPOSITEURS;
  else process.env.GAZETTE_IA_COMPOSITEURS = avant;
});
