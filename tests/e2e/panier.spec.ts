import { expect, test } from "@playwright/test";
import { acceptCookies, signUp, waitForHydration } from "./helpers";

/**
 * Panier latéral (cahier des modifications du 27/10) : sur un ordinateur portable ou un téléphone,
 * la pièce ajoutée se voit tout de suite, avec sa photo, sa quantité et « Retirer » ; la zone des
 * lignes défile à la molette malgré le défilement doux du site ; retirer une pièce recalcule le total.
 */
async function addPiece(page: import("@playwright/test").Page, handle: string) {
  await page.goto(`/boutique/${handle}`);
  await page.locator(".product-form .chip").first().click();
  await page.locator(".product-form__actions").getByRole("button", { name: "Ajouter au panier" }).click();
  const drawer = page.locator("dialog.drawer");
  await expect(drawer).toBeVisible();
  // le panier glisse depuis la droite : mesurer une fois l'animation finie
  await drawer.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
}

for (const size of [
  { name: "ordinateur portable", width: 1280, height: 700 },
  { name: "téléphone", width: 375, height: 667 },
]) {
  test(`panier sur ${size.name} : pièce ajoutée visible, quantité, molette, retrait et total`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await acceptCookies(page);
    await addPiece(page, "body-aura");
    await page.keyboard.press("Escape");
    await addPiece(page, "robe-odessa");
    const drawer = page.locator("dialog.drawer");
    const body = drawer.locator(".drawer__body");
    const added = drawer.locator(".cart-line", { hasText: "La robe Odessa" });
    // la pièce ajoutée, sa photo, sa quantité et « Retirer » tiennent dans la zone visible
    const zone = (await body.boundingBox())!;
    for (const part of [added.locator(".cart-line__media"), added.locator(".cart-line__qty"), added.getByRole("button", { name: "Retirer", exact: true })]) {
      const box = (await part.boundingBox())!;
      expect(box.y, "en haut de la zone").toBeGreaterThanOrEqual(zone.y - 1);
      expect(box.y + box.height, "en bas de la zone").toBeLessThanOrEqual(zone.y + zone.height + 1);
    }
    await expect(added.locator(".cart-line__media img")).toBeVisible();
    await expect(added.locator(".cart-line__qty")).toContainText("Quantité");
    await expect(added.getByRole("group", { name: /Quantité/ })).toContainText("1");
    // molette dans le panier (ordinateur) : la zone des lignes défile
    if (size.width > 1024) {
      await body.evaluate((el) => el.scrollTo(0, 0));
      await page.mouse.move(zone.x + zone.width / 2, zone.y + zone.height / 2);
      await page.mouse.wheel(0, 400);
      await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    }
    // retirer une pièce : la ligne disparaît et le total se recalcule
    const total = drawer.locator(".drawer__total dd");
    await expect(total).toHaveText(/^170\s€$/);
    await drawer.locator(".cart-line", { hasText: "Le body Aura" }).getByRole("button", { name: "Retirer", exact: true }).click();
    await expect(drawer.locator(".cart-line")).toHaveCount(1);
    await expect(total).toHaveText(/^100\s€$/);
  });
}

/**
 * « Le panier ne fonctionne pas sur tous les modèles » (23/12) : sans taille choisie, « Ajouter au
 * panier » n'écrivait qu'une petite phrase, et la pièce semblait ne pas s'ajouter. Il appelle
 * maintenant les tailles, et celle que l'on touche ajoute aussitôt la pièce, sur chaque modèle.
 */
test.describe("Ajouter au panier, sur chaque modèle", () => {
  test("sans taille choisie, le bouton appelle les tailles, et la taille touchée ajoute la pièce", async ({ page }) => {
    test.slow();
    await acceptCookies(page);
    await page.goto("/boutique");
    const pieces = [...new Set(await page.locator('main a[href^="/boutique/"]').evaluateAll((l) => l.map((a) => a.getAttribute("href")!)))];
    expect(pieces.length).toBeGreaterThanOrEqual(7);
    const drawer = page.locator("dialog.drawer");
    for (const [i, href] of pieces.entries()) {
      await page.goto(href);
      await waitForHydration(page);
      const nom = (await page.getByRole("heading", { level: 1 }).textContent())!;
      await page.locator(".product-form__actions").getByRole("button", { name: "Ajouter au panier" }).click();
      await expect(page.locator(".product-form__status"), nom).toContainText(/Choisissez votre taille\s: la pièce s’ajoute aussitôt/);
      await expect(page.locator(".product-form .size-picker"), nom).toBeInViewport({ ratio: 1 });
      await expect(drawer).toBeHidden();
      await page.locator(".product-form .chip").nth(1).click();
      await expect(drawer.locator(".cart-line"), nom).toHaveCount(i + 1);
      await expect(drawer.locator(".cart-line__title", { hasText: nom }), nom).toBeVisible();
    }
  });

  test("au clavier, les flèches parcourent les tailles sans rien ajouter, puis le bouton ajoute", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique/robe-odessa");
    await waitForHydration(page);
    const ajouter = page.locator(".product-form__actions").getByRole("button", { name: "Ajouter au panier" });
    await ajouter.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".product-form__status")).toHaveText("Merci de choisir une taille.");
    await expect(page.locator(".product-form .size-picker input").first()).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".product-form__status")).toContainText("confectionnée pour vous");
    await expect(page.locator("dialog.drawer")).toBeHidden();
    await ajouter.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("dialog.drawer .cart-line__title", { hasText: "La robe Odessa" })).toBeVisible();
  });

  test("cliente connectée : la taille de son compte est déjà choisie, la pièce part en un geste", async ({ page }) => {
    await acceptCookies(page);
    await signUp(page, `taille.${Date.now().toString(36)}@exemple.fr`);
    await page.getByRole("tab", { name: /Mes tailles/ }).click();
    await page.getByLabel("Robes").selectOption("L");
    await page.getByRole("button", { name: "Enregistrer mes tailles" }).click();
    await expect(page.getByText("Vos tailles sont enregistrées.")).toBeVisible();
    await page.goto("/boutique/robe-odessa");
    await expect(page.locator(".product-form__status")).toContainText(/Taille L, celle de votre compte/);
    await page.locator(".product-form__actions").getByRole("button", { name: "Ajouter au panier" }).click();
    await expect(page.locator("dialog.drawer .cart-line", { hasText: "La robe Odessa" })).toContainText(/Taille\sL(?![a-zà-ÿ])/);
    // aucune taille de haut enregistrée : le body la demande encore
    await page.goto("/boutique/body-aura");
    await waitForHydration(page);
    await expect(page.locator(".product-form .size-picker input:checked")).toHaveCount(0);
  });
});
