// Tests de la retouche des textes de la rédaction (L4-11). Lancer : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { textesDeLaPage, remplacerTexte, ErreurRetouche } from "./retouche.ts";

const page = `<section class="page"><style>.x{color:red}</style><h2>L&rsquo;automne&nbsp;!</h2>
<p class="leg">{{legende:p3}}</p><p><span>Un mois entier</span><span>en dix photos.</span></p><span>3</span></section>`;

test("les textes de la rédaction sont proposés, jamais les balises ni le CSS", () => {
  const textes = textesDeLaPage(page).map((t) => t.texte);
  assert.deepEqual(textes, ["L’automne !", "Un mois entier", "en dix photos.", "3"]);
});

test("un texte corrigé remplace seulement le sien, échappé", () => {
  const titre = textesDeLaPage(page)[0];
  const html = remplacerTexte(page, titre.index, "Tout <b>feu</b>");
  assert.match(html, /<h2>Tout &lt;b&gt;feu&lt;\/b&gt;<\/h2>/);
  assert.match(html, /\{\{legende:p3\}\}/);
  assert.equal(textesDeLaPage(html).length, 4);
});

test("on ne peut ni glisser une balise, ni vider un texte, ni viser une légende", () => {
  const titre = textesDeLaPage(page)[0];
  assert.throws(() => remplacerTexte(page, titre.index, "{{legende:p1}}"), ErreurRetouche);
  assert.throws(() => remplacerTexte(page, titre.index, "   "), ErreurRetouche);
  const indexLegende = page.split(/(<[^>]*>)/).findIndex((m) => m.includes("{{"));
  assert.throws(() => remplacerTexte(page, indexLegende, "Autre légende"), ErreurRetouche);
});
