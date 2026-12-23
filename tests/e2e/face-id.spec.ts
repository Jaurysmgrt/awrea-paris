/**
 * Connexion à l'Atelier par Face ID ou l'empreinte (clés d'accès, lib/auth/passkeys.ts), avec un
 * authentificateur virtuel de Chromium qui joue le rôle du téléphone : ajout juste après le code,
 * entrée d'un geste, alerte par e-mail, retrait dans les Réglages, puis refus d'une clé retirée ou
 * d'une réponse fabriquée.
 */
import { expect, test } from "@playwright/test";
import { accepterConfirmation, adminLogin, ATELIER } from "./admin-auth";
import { outbox } from "./helpers";

test("Face ID : ajouter cet appareil, entrer d'un geste, retirer", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "authentificateur virtuel de Chromium");
  test.setTimeout(180_000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });

  // nouvel appareil : l'adresse et le mot de passe d'abord, Face ID en simple lien (une clé
  // synchronisée depuis un autre appareil reste utilisable), sans boîte « aucune clé » d'emblée
  await page.goto(ATELIER);
  const continuer = page.getByRole("button", { name: "Continuer" });
  const faceIdLien = page.getByRole("button", { name: "Entrer avec Face ID ou l’empreinte" });
  await expect(continuer).not.toHaveClass(/btn--outline/);
  await expect(faceIdLien).toHaveClass(/btn--link/);
  expect(await continuer.evaluate((c, l) => Boolean(c.compareDocumentPosition(l!) & Node.DOCUMENT_POSITION_FOLLOWING), await faceIdLien.elementHandle())).toBe(true);

  // après le code, l'Atelier propose Face ID sur cet appareil
  await adminLogin(page, { faceId: "ajouter" });
  await expect.poll(() => outbox().some((m) => m.subject === "Face ID ou empreinte ajouté à l’Atelier")).toBeTruthy();
  await page.goto(`${ATELIER}/reglages`);
  const section = page.locator("#face-id");
  await expect(section.locator(".faceid-cle")).toHaveCount(1);

  // la session fermée, un geste suffit
  await page.context().clearCookies();
  await page.goto(ATELIER);
  // appareil où Face ID a servi : il passe en premier, en bouton plein
  await expect(page.getByRole("button", { name: "Entrer avec Face ID ou l’empreinte" })).not.toHaveClass(/btn--link/);
  await page.getByRole("button", { name: "Entrer avec Face ID ou l’empreinte" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bonjour." })).toBeVisible();

  // une réponse fabriquée, ou sans défi, n'ouvre rien
  const fausse = { id: "AAAA", rawId: "AAAA", type: "public-key", response: { clientDataJSON: "AAAA", authenticatorData: "AAAA", signature: "AAAA" }, clientExtensionResults: {} };
  expect((await page.request.post(`${ATELIER}/api/login/passkey`, { data: fausse })).status()).toBe(401);
  await page.request.post(`${ATELIER}/api/login/passkey/options`);
  expect((await page.request.post(`${ATELIER}/api/login/passkey`, { data: fausse })).status()).toBe(401);
  // ajouter une clé demande une session ouverte
  const visiteuse = await page.context().browser()!.newContext();
  const base = page.url().split(ATELIER)[0];
  expect((await visiteuse.request.post(`${base}${ATELIER}/api/securite/passkey/options`)).status()).not.toBe(200);
  await visiteuse.close();

  // retirée dans les Réglages, la clé n'ouvre plus l'Atelier
  await page.goto(`${ATELIER}/reglages`);
  await section.getByRole("button", { name: "Retirer" }).click();
  await accepterConfirmation(page);
  await expect(section.locator(".faceid-cle")).toHaveCount(0);
  await page.context().clearCookies();
  await page.goto(ATELIER);
  await page.getByRole("button", { name: "Entrer avec Face ID ou l’empreinte" }).click();
  await expect(page.locator(".field__error")).toContainText("Cette clé n’ouvre pas l’Atelier");
});

test.describe("sur un téléphone Android", () => {
  test.use({ userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36", viewport: { width: 412, height: 915 } });

  test("les boutons parlent d'empreinte, et les Réglages expliquent l'ajout sur un autre appareil", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "authentificateur virtuel de Chromium");
    test.setTimeout(120_000);
    await page.goto(ATELIER);
    await expect(page.getByRole("button", { name: "Entrer avec votre empreinte" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Face ID/ })).toHaveCount(0);
    // un « Plus tard » d'il y a longtemps ne cache plus l'empreinte ; un nouveau vaut une semaine
    await page.evaluate(() => localStorage.setItem("awrea-atelier-faceid", "1"));
    await adminLogin(page, { faceId: "plus-tard" });
    expect(await page.evaluate(() => Date.now() - Number(localStorage.getItem("awrea-atelier-faceid")))).toBeLessThan(60_000);
    await page.goto(`${ATELIER}/reglages`);
    const section = page.locator("#face-id");
    await expect(section.getByRole("heading", { level: 2, name: "Face ID et empreinte" })).toBeVisible();
    await expect(section.getByRole("button", { name: "Ajouter votre empreinte sur cet appareil" })).toBeVisible();
    await expect(section.getByRole("heading", { name: "Sur un autre téléphone, une tablette ou un ordinateur" })).toBeVisible();
    await expect(section.locator("ol li")).toHaveCount(3);
  });
});
