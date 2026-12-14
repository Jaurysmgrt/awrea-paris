/**
 * Prise de rendez-vous fermée au public (demande de la créatrice du 14/12) : la page renvoie vers
 * Contact, la réservation ne répond plus et aucun lien du site n'y mène. Les rendez-vous déjà pris
 * gardent leur lien d'annulation signé : un lien falsifié ne fait toujours rien.
 * (Le parcours de réservation du 02/11 reste dans l'historique Git et revient avec
 * PRISE_DE_RENDEZ_VOUS_EN_LIGNE, lib/appointments.ts.)
 */
import { expect, test } from "@playwright/test";
import { acceptCookies, waitForHydration } from "./helpers";

test("la page « Prendre rendez-vous » renvoie vers Contact, avec ou sans type choisi", async ({ page }) => {
  await acceptCookies(page);
  for (const chemin of ["/rendez-vous", "/rendez-vous?type=sur-mesure"]) {
    await page.goto(chemin);
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  await waitForHydration(page);
  // la page Contact ne propose plus de prise de rendez-vous
  await expect(page.getByRole("link", { name: "Prendre rendez-vous" })).toHaveCount(0);
  await expect(page.locator("a[href^='/rendez-vous']")).toHaveCount(0);
});

test("la réservation ne répond plus ; un lien d'annulation falsifié ne fait rien", async ({ request }) => {
  expect((await request.get("/api/rendez-vous?type=visio")).status()).toBe(404);
  const reserver = await request.post("/api/rendez-vous", { data: { type: "visio", day: "2027-01-12", time: "11:00", name: "Camille Essai", email: "rdv.ferme@exemple.fr", consent: true } });
  expect(reserver.status()).toBe(404);
  expect((await reserver.json()).error).toMatch(/fermée/);
  expect((await request.post("/api/rendez-vous/annuler", { data: { id: "RDV-0000ABCD", jeton: "faux" } })).status()).toBe(400);
});

test("aucun lien vers la prise de rendez-vous sur les pages qui y menaient", async ({ page }) => {
  await acceptCookies(page);
  for (const chemin of ["/", "/sur-commande", "/guide-des-tailles", "/faq", "/boutique/robe-odessa"]) {
    await page.goto(chemin);
    await expect(page.locator("a[href^='/rendez-vous']"), chemin).toHaveCount(0);
  }
});
