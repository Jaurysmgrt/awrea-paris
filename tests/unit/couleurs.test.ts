/**
 * Couleurs d'une pièce (20/12) : la première couleur garde les références des tailles, chaque autre
 * couleur a les siennes ; le panier retrouve la taille et la couleur ; la galerie montre les photos
 * de la couleur choisie, puis celles rangées dans aucune couleur.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { couleursDe, imagesCouleur, tailleEtCouleur, trouverVariante, variantesCouleur } from "@/lib/commerce/couleurs";
import { products } from "@/data/demo/products";
import type { Product } from "@/lib/commerce/types";

const image = (src: string) => ({ src, alt: src, width: 10, height: 15 });
const piece = {
  handle: "top-essai",
  variants: [
    { id: "essai-s", sku: "AW-ESS-S", size: "S" as const },
    { id: "essai-m", sku: "AW-ESS-M", size: "M" as const },
  ],
  images: [image("/b1"), image("/n1"), image("/dos")],
  couleurs: [
    { teinte: "blanc" as const, photos: ["/b1"] },
    { teinte: "noir" as const, photos: ["/n1"] },
  ],
} satisfies Pick<Product, "handle" | "variants" | "images" | "couleurs">;

test("une seule couleur : aucune pastille", () => {
  assert.deepEqual(couleursDe({ couleurs: [{ teinte: "noir", photos: [] }] }), []);
  assert.deepEqual(couleursDe({}), []);
});

test("la première couleur garde les références, les autres ont les leurs", () => {
  assert.deepEqual(variantesCouleur(piece, "blanc"), piece.variants);
  const noir = variantesCouleur(piece, "noir");
  assert.equal(noir[1].id, "essai-m--noir");
  assert.equal(noir[1].sku, "AW-ESS-M-NOI");
  assert.equal(noir[1].size, "M");
});

test("le panier retrouve la taille et la couleur d'une référence", () => {
  assert.equal(trouverVariante([piece], "essai-s")?.couleur, "blanc");
  const r = trouverVariante([piece], "essai-m--noir");
  assert.equal(r?.v.size, "M");
  assert.equal(r?.couleur, "noir");
  assert.equal(trouverVariante([piece], "essai-m--rouge"), null);
  assert.equal(trouverVariante([piece], "essai-m--ivoire"), null);
});

test("la galerie montre les photos de la couleur, puis les photos communes", () => {
  assert.deepEqual(imagesCouleur(piece, "noir").map((i) => i.src), ["/n1", "/dos"]);
  assert.deepEqual(imagesCouleur(piece, "blanc").map((i) => i.src), ["/b1", "/dos"]);
  assert.deepEqual(imagesCouleur({ images: piece.images }, null).map((i) => i.src), ["/b1", "/n1", "/dos"]);
});

test("la ligne du panier dit la taille et la couleur", () => {
  const t = { ligne: "{taille} · {couleur}", noms: { blanc: "Blanc", noir: "Noir", ivoire: "Ivoire", pierre: "Pierre", taupe: "Taupe" } };
  assert.equal(tailleEtCouleur("M", "noir", t), "M · Noir");
  assert.equal(tailleEtCouleur("M", undefined, t), "M");
});

test("le top Evina se propose en blanc et en noir", () => {
  const evina = products.find((p) => p.handle === "top-evina");
  assert.ok(evina);
  assert.deepEqual(couleursDe(evina).map((c) => c.teinte), ["blanc", "noir"]);
  assert.equal(imagesCouleur(evina, "noir")[0].src, "/media/img/evina-noir");
});
