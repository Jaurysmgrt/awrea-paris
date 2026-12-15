/**
 * Tri des pièces par prix (demande du 15/12) : croissant ou décroissant, à prix égal l'ordre de la
 * Maison, sans tri l'ordre de la Maison ; seules les valeurs connues de l'adresse sont reprises ;
 * les deux langues nomment les mêmes tris.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readFilters, sortPieces, SORT_ORDERS, filterQuery } from "@/components/commerce/piece-filters";
import type { Product } from "@/lib/commerce/types";

const piece = (handle: string, price: number) => ({ handle, price }) as unknown as Product;
const maison = [piece("robe-aria", 20400), piece("body-aura", 7000), piece("top-evina", 7000), piece("robe-odessa", 10000)];
const handles = (ps: Product[]) => ps.map((p) => p.handle);
const allowed = { categories: [], sizes: [], bands: [], collections: [] };

test("prix croissant : du moins cher au plus cher, à prix égal l'ordre de la Maison", () => {
  assert.deepEqual(handles(sortPieces(maison, "prix-croissant")), ["body-aura", "top-evina", "robe-odessa", "robe-aria"]);
});

test("prix décroissant : du plus cher au moins cher, à prix égal l'ordre de la Maison", () => {
  assert.deepEqual(handles(sortPieces(maison, "prix-decroissant")), ["robe-aria", "robe-odessa", "body-aura", "top-evina"]);
});

test("sans tri ou tri inconnu : l'ordre de la Maison, la liste reçue n'est jamais modifiée", () => {
  const copie = [...maison];
  assert.deepEqual(handles(sortPieces(maison, undefined)), handles(copie));
  assert.deepEqual(handles(sortPieces(maison, "nom")), handles(copie));
  sortPieces(maison, "prix-croissant");
  assert.deepEqual(handles(maison), handles(copie));
});

test("l'adresse : seul un tri connu est repris, et il se partage avec les filtres", () => {
  assert.equal(readFilters({ tri: "prix-croissant" }, allowed).tri, "prix-croissant");
  assert.equal(readFilters({ tri: "prix-decroissant" }, allowed).tri, "prix-decroissant");
  assert.equal(readFilters({ tri: "gratuit" }, allowed).tri, undefined);
  assert.equal(filterQuery({ categorie: "robe", tri: "prix-croissant" }), "categorie=robe&tri=prix-croissant");
});

test("les deux langues nomment les mêmes tris", () => {
  for (const lang of ["fr", "en"]) {
    const f = JSON.parse(readFileSync(`content/site/${lang}/boutique.json`, "utf8")).filtres;
    assert.ok(f.groupes.tri && f.tout.tri, lang);
    assert.deepEqual(Object.keys(f.tri).sort(), [...SORT_ORDERS].sort(), lang);
  }
});
