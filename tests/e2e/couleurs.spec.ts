import { expect, test } from "@playwright/test";
import { accepterConfirmation, adminLogin, ATELIER } from "./admin-auth";

/**
 * Couleurs d'une pièce (20/12) : sur la fiche du top Evina, une pastille blanche et une noire sous
 * les tailles ; la galerie montre les photos de la couleur choisie, l'adresse la garde, et le
 * panier dit la taille et la couleur. Dans l'Atelier, la rubrique « Couleurs » règle les couleurs
 * de chaque pièce, et un brouillon se supprime.
 */
const refuserCookies = async (page: import("@playwright/test").Page) => {
  const d = page.getByRole("dialog", { name: "Cookies" });
  if (await d.isVisible().catch(() => false)) await d.getByRole("button", { name: "Tout refuser", exact: true }).click();
};

test("top Evina : pastilles blanche et noire, photos et panier de la couleur choisie", async ({ page }) => {
  await page.goto("/boutique/top-evina");
  await refuserCookies(page);
  const couleurs = page.getByRole("group", { name: /Couleur/ });
  await expect(couleurs).toContainText("Couleur : Blanc");
  await expect(couleurs.getByRole("radio")).toHaveCount(2);
  await expect(couleurs.getByRole("radio", { name: "Blanc" })).toBeChecked();
  await expect(page.locator(".gallery__slide--image img").first()).toHaveAttribute("src", /evina-1/);

  await couleurs.locator("label", { has: page.getByRole("radio", { name: "Noir" }) }).click();
  await expect(couleurs.getByRole("radio", { name: "Noir" })).toBeChecked();
  await expect(couleurs).toContainText("Couleur : Noir");
  await expect(page).toHaveURL(/\?couleur=noir$/);
  await expect(page.locator(".gallery__slide--image img").first()).toHaveAttribute("src", /evina-noir/);

  await page.locator(".product-form .size-picker").first().getByText("M", { exact: true }).click();
  await page.locator(".product-form").first().getByRole("button", { name: /Ajouter au panier/ }).click();
  const panier = page.getByRole("dialog", { name: /Panier/ });
  const ligne = panier.locator('.cart-line[data-variant="evina-m--noir"]');
  await expect(ligne).toBeVisible();
  await expect(ligne).toContainText("M · Noir");

  // un lien partagé rouvre la même couleur
  await page.goto("/boutique/top-evina?couleur=noir");
  await expect(page.getByRole("group", { name: /Couleur/ }).getByRole("radio", { name: "Noir" })).toBeChecked();
});

test("une pièce d'une seule couleur ne montre aucune pastille", async ({ page }) => {
  await page.goto("/boutique/top-kira");
  await expect(page.locator(".product-form").first().getByRole("group", { name: /Couleur/ })).toHaveCount(0);
});

test("Atelier : couleurs d'une pièce, puis suppression du brouillon", async ({ page, browser }) => {
  await adminLogin(page);
  await page.goto(`${ATELIER}/catalogue/top-evina`);
  const rubrique = page.getByRole("region", { name: "Couleurs" });
  await expect(rubrique.getByLabel("Couleur montrée d’abord")).toHaveValue("blanc");
  await expect(rubrique.getByLabel("Couleur 2")).toHaveValue("noir");

  // une copie du top Kira : on lui donne deux couleurs, puis on la supprime
  await page.goto(`${ATELIER}/catalogue/top-kira`);
  await page.getByRole("button", { name: "Dupliquer" }).click();
  await expect(page).toHaveURL(new RegExp(`${ATELIER}/catalogue/top-kira-copie(-\\d+)?$`));
  const handle = page.url().split("/").pop()!;
  const couleurs = page.getByRole("region", { name: "Couleurs" });
  await couleurs.getByRole("button", { name: "Ajouter une couleur" }).click();
  await couleurs.getByLabel("Couleur montrée d’abord").selectOption("noir");
  await couleurs.getByRole("button", { name: "Ajouter une couleur" }).click();
  await couleurs.getByLabel("Couleur 2").selectOption("pierre");
  await couleurs.getByRole("button", { name: "Enregistrer les couleurs" }).click();
  await expect(couleurs.getByRole("status")).toContainText("Les pastilles sont sur la fiche");
  await page.reload();
  await expect(page.getByRole("region", { name: "Couleurs" }).getByLabel("Couleur 2")).toHaveValue("pierre");

  // « Supprimer » n'existe que pour un brouillon, et demande une confirmation
  await page.getByRole("button", { name: "Supprimer" }).click();
  await accepterConfirmation(page);
  await expect(page).toHaveURL(new RegExp(`${ATELIER}/catalogue$`));
  await expect(page.locator(`a[href="${ATELIER}/catalogue/${handle}"]`)).toHaveCount(0);
  expect((await page.goto(`${ATELIER}/catalogue/${handle}`))?.status()).toBe(404);
  const visiteuse = await browser.newContext();
  try {
    expect((await (await visiteuse.newPage()).goto(`/boutique/${handle}`))?.status()).toBe(404);
  } finally {
    await visiteuse.close();
  }

  // une pièce en ligne ne se supprime pas
  const r = await page.request.post(`${ATELIER}/api/pieces/top-kira/supprimer`, { data: {} });
  expect(r.status()).toBe(400);
});
