import { test } from "node:test";
import assert from "node:assert/strict";
import { pieceAuMasculin } from "../../lib/commerce/accord.ts";

test("la phrase sous le prix s'accorde avec le nom de la pièce", () => {
  for (const t of ["Le body Aura", "Le top Kira", "Un caraco", " le body Gaïa"]) assert.equal(pieceAuMasculin(t), true, t);
  for (const t of ["La robe Aria", "L’étole Lena", "Une jupe", "Aria", "Leïla", "The Aura body", ""]) assert.equal(pieceAuMasculin(t), false, t);
});
