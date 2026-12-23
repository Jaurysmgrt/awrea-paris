/**
 * Mesure de la Maison (06/12) : seuls une vue de pièce ou une étape connue du parcours sont
 * acceptés (aucune donnée personnelle), et le taux de commande du rapport du lundi est juste.
 * Depuis le 23/12, toutes les visites comptent, avec leur provenance par famille.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { MesureSchema, PROVENANCES, PROVENANCE_LABELS, piecesSuivies, provenanceDe, tauxDeCommande } from "@/lib/analytics/mesure";
import { canalDeLaVisite } from "@/components/analytics/source";

test("seuls une vue de pièce ou une étape connue sont acceptées", () => {
  assert.ok(MesureSchema.safeParse({ etape: "visite" }).success);
  assert.ok(MesureSchema.safeParse({ etape: "panier" }).success);
  assert.ok(MesureSchema.safeParse({ etape: "paiement" }).success);
  assert.ok(MesureSchema.safeParse({ handle: "robe-aria" }).success);
  assert.ok(MesureSchema.safeParse({ etape: "visite", provenance: "instagram" }).success);
  assert.ok(!MesureSchema.safeParse({ etape: "visite", provenance: "https://exemple.fr/cliente" }).success);
  assert.ok(!MesureSchema.safeParse({ etape: "panier", provenance: "instagram" }).success);
  assert.ok(MesureSchema.safeParse({ etape: "panier", handle: "robe-aria" }).success);
  assert.ok(!MesureSchema.safeParse({ etape: "paiement", handle: "robe-aria" }).success);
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

const site = new URL("https://awrea-paris.vercel.app/boutique/robe-aria");
const avec = (q: string) => new URL(`https://awrea-paris.vercel.app/${q}`);

test("une visite compte à l'arrivée : ni page rechargée, ni retour du paiement ou de la connexion", () => {
  assert.equal(canalDeLaVisite(site, ""), "direct");
  assert.equal(canalDeLaVisite(site, "https://l.instagram.com/"), "instagram");
  assert.equal(canalDeLaVisite(site, "https://www.google.com/", "navigate"), "google");
  assert.equal(canalDeLaVisite(site, "", "reload"), null);
  assert.equal(canalDeLaVisite(site, "https://www.google.com/", "back_forward"), null);
  assert.equal(canalDeLaVisite(site, "https://awrea-paris.vercel.app/"), null);
  assert.equal(canalDeLaVisite(site, "https://checkout.stripe.com/c/pay/x"), null);
  assert.equal(canalDeLaVisite(site, "https://accounts.google.com/"), null);
  assert.equal(canalDeLaVisite(site, "https://longgfpfcdskhdmqkrek.supabase.co/"), null);
});

test("provenance : quelques familles nommées, jamais l'adresse d'un site", () => {
  const de = (url: URL, page = "") => provenanceDe(canalDeLaVisite(url, page)!);
  assert.equal(de(site), "direct");
  assert.equal(de(avec("?utm_source=ig")), "instagram");
  assert.equal(de(avec("?utm_source=instagram&utm_medium=paid")), "publicite");
  assert.equal(de(avec("?gclid=x")), "publicite");
  assert.equal(de(avec("?utm_source=newsletter")), "lettre");
  assert.equal(de(site, "https://chatgpt.com/"), "ia");
  assert.equal(de(site, "https://www.bing.com/"), "moteurs");
  assert.equal(de(site, "https://blog.exemple.fr/ma-page"), "autre");
  assert.equal(provenanceDe("constructor"), "autre");
  for (const p of PROVENANCES) assert.ok(PROVENANCE_LABELS[p]);
});

test("une pièce retirée du catalogue garde son nom dans les années passées", () => {
  const connues = { "robe-dautrefois": "La robe d’autrefois", "robe-aria": "Ancien nom" };
  assert.deepEqual(piecesSuivies(connues, [{ handle: "robe-aria", title: "La robe Aria" }]), [
    { handle: "robe-dautrefois", title: "La robe d’autrefois", retiree: true },
    { handle: "robe-aria", title: "La robe Aria", retiree: false },
  ]);
  assert.ok(piecesSuivies(connues, []).every((p) => !p.retiree));
});
