/**
 * Couleurs d'une pièce (20/12) : la première couleur garde les références des tailles, chaque autre
 * couleur a les siennes ; le panier retrouve la taille et la couleur ; la galerie montre les photos
 * de la couleur choisie, puis celles rangées dans aucune couleur.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { couleursDe, enTaille, imagesCouleur, tailleDuCertificat, tailleEtCouleur, trouverVariante, variantesCouleur } from "@/lib/commerce/couleurs";
import { products } from "@/data/demo/products";
import { piecesARendre } from "@/lib/commerce/remboursement";
import { linesOf } from "@/lib/invoices/calcul";
import { confectionAlerts } from "@/lib/agents/confection";
import type { Order, Product } from "@/lib/commerce/types";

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

// 22/12 : la couleur choisie manquait dans la facture, l'e-mail « Commande reçue », la liste de
// confection, le compte, les retours et le certificat, alors que la pièce est faite à la demande
test("la facture et la liste de confection disent la couleur", () => {
  const commande = { lines: [{ title: "Le top Evina", handle: "top-evina", size: "M", color: "noir", quantity: 1, unitPrice: 12000 }], shipping: { method: "Colissimo", price: 0 }, total: 12000 } as unknown as Order;
  assert.equal(linesOf(commande)[0].detail, "Taille M · Noir · création sur demande");
  const sans = { ...commande, lines: [{ ...commande.lines[0], color: undefined }] };
  assert.equal(linesOf(sans)[0].detail, "Taille M · création sur demande");
  const evina = products.find((p) => p.handle === "top-evina")!;
  const alerte = confectionAlerts([{ ...commande, id: "o-1", number: "AW-1", name: "Camille D.", email: "camille@exemple.fr", status: "paid", createdAt: "2026-01-02T10:00:00.000Z" } as Order], [evina], new Date("2026-12-22T10:00:00.000Z"));
  assert.deepEqual(alerte[0].pieces, ["Le top Evina (M · Noir)"]);
});

test("une phrase et un certificat disent la couleur, dans la langue de la page", () => {
  const en = { ligne: "{taille} · {couleur}", noms: { blanc: "White", noir: "Black", ivoire: "Ivory", pierre: "Stone", taupe: "Taupe" } };
  assert.equal(enTaille("Le top Evina", "M", "noir"), "Le top Evina en taille M, en noir");
  assert.equal(enTaille("Le top Kira", "M"), "Le top Kira en taille M");
  assert.equal(tailleDuCertificat("M · Noir", en), "M · Black");
  assert.equal(tailleDuCertificat("M · Noir", undefined), "M · Noir");
  assert.equal(tailleDuCertificat("M", en), "M");
});

test("un retour compte chaque couleur à part, sans jamais rendre deux fois la même pièce", () => {
  const ligne = { title: "Le top Evina", handle: "top-evina", size: "M", quantity: 1, unitPrice: 12000 };
  const lignes = [{ ...ligne, color: "blanc" }, { ...ligne, color: "noir" }, { ...ligne, handle: "sur-mesure-1" }] as unknown as Order["lines"];
  assert.deepEqual(piecesARendre(lignes, []).map((l) => l.color), ["blanc", "noir"]);
  assert.deepEqual(piecesARendre(lignes, [{ handle: "top-evina", size: "M", color: "blanc" }]).map((l) => l.color), ["noir"]);
  // retour d'avant le 22/12, sans couleur : prudence, aucune des deux ne se rend une seconde fois
  assert.deepEqual(piecesARendre(lignes, [{ handle: "top-evina", size: "M" }]), []);
  // une pièce sans couleur, commandée en deux exemplaires : il en reste une
  const deux = [{ ...ligne, handle: "top-kira", quantity: 2 }] as unknown as Order["lines"];
  assert.equal(piecesARendre(deux, [{ handle: "top-kira", size: "M" }]).length, 1);
});
