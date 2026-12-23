/**
 * Textes des fiches remis au propre à la lecture (22/12, accord de la créatrice) : les fautes
 * relevées en ligne, les espaces en double, les apostrophes. Rien d'autre ne change.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fichePropre, textePropre } from "@/lib/commerce/textes-propres";
import { products } from "@/data/demo/products";
import { checkText, errorsOf } from "@/lib/writing/rules";

const N = "\u00a0";

test("fiches : les fautes relevées en ligne sont corrigées, le reste de la phrase intact", () => {
  assert.equal(textePropre("Un pièce élégante avec un bijou délicatement placé"), "Une pièce élégante avec un bijou délicatement placé");
  assert.equal(textePropre("manches trois-quart froncées a la base de la poitrine devant et dos."), "manches trois-quarts froncées à la base de la poitrine devant et dos.");
  assert.equal(textePropre("parfaite pour une tenue de soirée chic et intemporel"), "parfaite pour une tenue de soirée chic et intemporelle.");
  assert.equal(textePropre("Top étole à manches trois-quart, taille froncée."), "Top étole à manches trois-quarts, taille froncée.");
  assert.equal(textePropre("Fente milieu dos fermé par un bouton doré"), "Fente milieu dos fermée par un bouton doré");
  assert.equal(textePropre("Maille stretching satinée"), "Maille stretch satinée");
});

test("fiches : ponctuation, majuscules et points oubliés, sans toucher au reste", () => {
  const t = [
    ["Top étole en maille stretch alliant fluidité et sophistication, ses fronces", "Top étole en maille stretch à la fois fluide et sophistiquée, ses fronces"],
    ["Fente milieu dos fermé par un bouton doré, Fermeture à l'entrejambe par des boutons pressions, finitions fines et détaillées.", "Fente milieu dos fermée par un bouton doré, fermeture à l’entrejambe par des boutons-pression, finitions fines et détaillées."],
    ["Découpes dentelles asymétriques", "Découpes de dentelle asymétriques"],
    ["Robe longue moulante sans manches, Pour choisir votre taille", "Robe longue moulante sans manches. Pour choisir votre taille"],
    ["Sa jupe ajustée, sublimée par des fronces au milieu devant épouse les courbes du corps", "Sa jupe ajustée, froncée au milieu devant, épouse les courbes du corps"],
    ["par boutons pressions. Finitions fines et détaillées", "par boutons-pression. Finitions fines et détaillées."],
    ["parfaite pour une tenue de soirée chic et intemporel", "parfaite pour une tenue de soirée chic et intemporelle."],
    // un détail de la liste n'a pas de point
    ["Finitions fines et détaillées", "Finitions fines et détaillées"],
  ];
  for (const [avant, apres] of t) {
    assert.equal(textePropre(avant), apres);
    assert.equal(textePropre(apres), apres);
  }
});

test("fiches : les textes pour Google, sans tiret et avec leurs espaces", () => {
  const t = [
    ["KIRA – Top de soirée élégant haut de gamme| Awrea Paris", "KIRA, top de soirée élégant | Awrea Paris"],
    ["ARIA, en dentelle guipure et maille stretch – Élégance haut de gamme | Awrea Paris", "ARIA, en dentelle guipure et maille stretch, élégance haut de gamme | Awrea Paris"],
    ["EVINA, la simplicité l'élégance haut de gamme| Awrea Paris", "EVINA, la simplicité, l’élégance haut de gamme | Awrea Paris"],
    ["Top étole à col en V et manches trois quart, taille en dentelle", "Top étole à col en V et manches trois-quarts, taille en dentelle"],
    ["manches amples et taille froncée, Créé sur demande par des artisans", "manches amples et taille froncée. Créé sur demande par des artisans"],
    ["Créé sur demande par des ateliers et artisans français", "Créé sur demande par des ateliers et artisans français."],
  ];
  for (const [avant, apres] of t) {
    assert.equal(textePropre(avant), apres);
    assert.equal(textePropre(apres), apres);
    assert.deepEqual(errorsOf(checkText(apres, { lang: "fr" })), []);
  }
});

test("fiches : les mots que la Maison évite sont remplacés, le reste de la phrase intact (23/12)", () => {
  const t = [
    ["La dentelle guipure aux reflets dorés apporte éclat et caractère à ce body d'exception, pour une allure précieuse et sophistiquée.", "La dentelle guipure aux reflets dorés apporte éclat et caractère à ce body drapé, pour une allure précieuse et sophistiquée."],
    ["Pensée pour sublimer la silhouette avec raffinement. Ses finitions délicates, ses matières soigneusement sélectionnées et son tombé élégant en font une pièce d’exception.", "Pensée pour dessiner la silhouette avec raffinement. Ses finitions délicates, ses matières soigneusement sélectionnées et son tombé élégant en font une pièce à part."],
    ["Une coupe asymétrique audacieuse sublimée par la finesse de la dentelle, pour une silhouette sculptée et une allure résolument élégante.", "Une coupe asymétrique audacieuse, adoucie par la finesse de la dentelle, pour une silhouette sculptée et une allure résolument élégante."],
    ["ce top étole sublime la silhouette par son élégance et son mouvement.", "ce top étole souligne la silhouette par son élégance et son mouvement."],
    ["Sa jupe ajustée, sublimée par des fronces au milieu devant, épouse les courbes du corps.", "Sa jupe ajustée, froncée au milieu devant, épouse les courbes du corps."],
  ];
  for (const [avant, apres] of t) {
    assert.equal(textePropre(avant), apres);
    assert.equal(textePropre(apres), apres);
    assert.deepEqual(errorsOf(checkText(apres, { lang: "fr", prose: true })), []);
  }
});

test("fiches : espaces en double et apostrophes droites", () => {
  assert.equal(textePropre("Drapé asymétrique à la poitrine,  fermeture à l'entrejambe par boutons pressions."), "Drapé asymétrique à la poitrine, fermeture à l’entrejambe par boutons-pression.");
  assert.equal(textePropre("fente milieu  dos"), "fente milieu dos");
  assert.equal(textePropre("Maille stretch satinée 85% polyamide / 15 % Elasthanne"), `Maille stretch satinée 85${N}% polyamide / 15${N}% élasthanne`);
});

test("fiches : un texte juste ne change pas, et corriger deux fois ne change rien de plus", () => {
  for (const t of ["Une pièce intemporelle, chic et intemporelle.", "Manches trois-quarts", "Fente milieu dos fermée par un bouton doré", "Maille stretch satinée", "Un top étole élégant", ""]) assert.equal(textePropre(t), t);
  const abime = "Un pièce  à l'encolure, manches trois-quart : 85% polyamide";
  assert.equal(textePropre(textePropre(abime)), textePropre(abime));
});

test("fiches : les pièces de départ sont déjà au propre ; prix, tailles, photos et nom jamais touchés", () => {
  for (const p of products) assert.deepEqual(fichePropre(p), p);
  const abimee = { ...products[0], details: ["Fermeture à l'entrejambe"], materials: [{ name: "Maille stretching satinée", fibres: [{ name: "Polyamide", percent: 85 }] }] };
  const propre = fichePropre(abimee);
  assert.deepEqual(propre.details, ["Fermeture à l’entrejambe"]);
  assert.deepEqual(propre.materials, [{ name: "Maille stretch satinée", fibres: [{ name: "Polyamide", percent: 85 }] }]);
  for (const c of ["title", "handle", "price", "variants", "images", "leadTime", "collection"] as const) assert.deepEqual(propre[c], abimee[c]);
  for (const t of propre.details) assert.deepEqual(errorsOf(checkText(t, { lang: "fr", prose: true })), []);
});

test("fiches : une fiche incomplète ne casse jamais la boutique", () => {
  const vide = { ...products[0], care: undefined, seo: undefined, materials: undefined, fit: undefined } as unknown as (typeof products)[number];
  assert.doesNotThrow(() => fichePropre(vide));
});
