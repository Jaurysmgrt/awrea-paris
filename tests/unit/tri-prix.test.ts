/**
 * Pièces rangées par prix (demande du 15/12 : « automatique du plus petit au plus grand, pas besoin
 * de filtre ») : du moins cher au plus cher, à prix égal l'ordre de la Maison, liste reçue intacte.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { byPrice } from "@/components/commerce/piece-filters";
import type { Product } from "@/lib/commerce/types";

const piece = (handle: string, price: number) => ({ handle, price }) as unknown as Product;
const maison = [piece("robe-aria", 20400), piece("body-aura", 7000), piece("top-evina", 7000), piece("robe-odessa", 10000)];
const handles = (ps: Product[]) => ps.map((p) => p.handle);

test("du plus petit prix au plus grand, à prix égal l'ordre de la Maison", () => {
  assert.deepEqual(handles(byPrice(maison)), ["body-aura", "top-evina", "robe-odessa", "robe-aria"]);
});

test("la liste reçue n'est pas modifiée", () => {
  const avant = handles(maison);
  byPrice(maison);
  assert.deepEqual(handles(maison), avant);
});
