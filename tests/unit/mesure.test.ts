/**
 * Mesure de la Maison (06/12) : seuls une vue de pièce ou une étape connue du parcours sont
 * acceptés (aucune donnée personnelle), et le taux de commande du rapport du lundi est juste.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { MesureSchema, tauxDeCommande } from "@/lib/analytics/mesure";

test("seuls une vue de pièce ou une étape connue sont acceptées", () => {
  assert.ok(MesureSchema.safeParse({ etape: "visite" }).success);
  assert.ok(MesureSchema.safeParse({ etape: "panier" }).success);
  assert.ok(MesureSchema.safeParse({ etape: "paiement" }).success);
  assert.ok(MesureSchema.safeParse({ handle: "robe-aria" }).success);
  assert.ok(!MesureSchema.safeParse({ etape: "commande" }).success);
  assert.ok(!MesureSchema.safeParse({ etape: "visite", email: "a@b.fr" }).success);
  assert.ok(!MesureSchema.safeParse({ handle: "" }).success);
  assert.ok(!MesureSchema.safeParse({ handle: "x".repeat(121) }).success);
  assert.ok(!MesureSchema.safeParse("visite").success);
});

test("taux de commande en pour cent, à la française", () => {
  assert.equal(tauxDeCommande(1, 3), "33,3\u00a0%");
  assert.equal(tauxDeCommande(2, 200), "1\u00a0%");
  assert.equal(tauxDeCommande(0, 50), "0\u00a0%");
  assert.equal(tauxDeCommande(0, 0), null);
});
