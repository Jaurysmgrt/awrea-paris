/**
 * Sous la fiche d'une pièce, faute de pièces choisies par la Maison : trois pièces de la même
 * collection, les autres familles d'abord, jamais la pièce elle-même.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { piecesVoisines } from "@/lib/commerce/voisines";
import type { Product } from "@/lib/commerce/types";

const piece = (handle: string, category: string, collection = "hypnotic-lace") => ({ handle, category, collection }) as unknown as Product;

test("la même collection, les autres familles d'abord, sans la pièce elle-même", () => {
  const toutes = [piece("robe-odessa", "robe"), piece("robe-aria", "robe"), piece("body-aura", "body"), piece("top-kira", "top"), piece("robe-autre", "robe", "autre"), piece("robe-sienna", "robe")];
  assert.deepEqual(piecesVoisines(toutes[0], toutes).map((p) => p.handle), ["body-aura", "top-kira", "robe-aria"]);
  assert.deepEqual(piecesVoisines(toutes[0], toutes, 5).map((p) => p.handle), ["body-aura", "top-kira", "robe-aria", "robe-sienna"]);
  assert.deepEqual(piecesVoisines(piece("seule", "robe", "vide"), toutes), []);
});
