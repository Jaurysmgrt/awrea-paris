import { expect, test } from "@playwright/test";
import { acceptCookies, outbox } from "./helpers";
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
  // le top seul (22/12) suit la couleur : en noir avec le noir, le blanc reste avec le blanc
  await expect(page.locator(".gallery__slide--image img")).toHaveCount(2);
  await expect(page.locator(".gallery__slide--image img").nth(1)).toHaveAttribute("src", /evina-seul-noir/);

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

// 22/12 : une couleur à une seule photo laissait un vide à droite sur téléphone, et « 1 / 1 ». Le noir
// d'Evina en a deux depuis : on essaie sur une copie du top, réglée dans l'Atelier puis supprimée
test("téléphone : une photo seule prend toute la largeur, sans compteur", async ({ page }) => {
  await adminLogin(page);
  const atelier = async (chemin: string, data: object = {}) => {
    const r = await page.request.post(`${ATELIER}/api/pieces/${chemin}`, { data });
    expect(r.ok(), `${chemin} : ${await r.text()}`).toBeTruthy();
    return (await r.json()) as { handle: string };
  };
  const { handle } = await atelier("top-evina/dupliquer");
  try {
    const photo = (nom: string) => `/media/img/${nom}`;
    await atelier(`${handle}/couleurs`, {
      couleurs: [
        { teinte: "blanc", photos: [photo("evina-1"), photo("evina-seul"), photo("evina-seul-noir")] },
        { teinte: "noir", photos: [photo("evina-noir")] },
      ],
    });
    await atelier(`${handle}/statut`, { statut: "en-ligne" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/boutique/${handle}?couleur=noir`);
    await refuserCookies(page);
    await expect(page.locator(".gallery__slide")).toHaveCount(1);
    const boite = (await page.locator(".gallery__slide--image img").first().boundingBox())!;
    expect(Math.round(boite.x)).toBe(Math.round(390 - boite.x - boite.width));
    await expect(page.locator(".gallery__count")).toHaveCount(0);
  } finally {
    await atelier(`${handle}/statut`, { statut: "brouillon" });
    await atelier(`${handle}/supprimer`);
  }
});

// 22/12 : la pièce est faite à la demande, et la couleur se perdait après la commande
test("la couleur suit la commande : e-mail, suivi, confection, retour et avoir", async ({ page }) => {
  test.setTimeout(120_000);
  await acceptCookies(page);
  const email = `couleur.${Date.now().toString(36)}@exemple.fr`;
  await page.request.post("/api/cart", { data: { type: "clear" } });
  for (const variantId of ["evina-m", "evina-m--noir"]) expect((await page.request.post("/api/cart", { data: { type: "add", variantId } })).ok()).toBeTruthy();
  const res = await page.request.post("/api/checkout", {
    data: { email, firstName: "Margaux", lastName: "Essai", address1: "12 rue de la Paix", zip: "75002", city: "Paris", country: "FR", shippingRateId: "fr-colissimo", paymentMethod: "card", testOutcome: "accepted", acceptTerms: true },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  const { number, access } = (await res.json()) as { number: string; access: string };

  // e-mail « Commande reçue » : chaque pièce avec sa couleur et la photo de sa couleur
  const recue = () => outbox().find((m) => m.to === email && m.text.includes(number));
  await expect.poll(() => Boolean(recue())).toBeTruthy();
  for (const x of ["M · Blanc", "M · Noir"]) expect(recue()!.html).toContain(x);
  expect(recue()!.html).toMatch(/evina-noir/);

  // Atelier : jusqu'à la livraison, par l'API de la fiche
  await adminLogin(page);
  for (const etape of ["in_production", "ready", "shipped", "delivered"]) {
    const r = await page.request.post(`${ATELIER}/api/commandes/${number}`, { data: { etape, ...(etape === "shipped" ? { tracking: "6A00000000000" } : {}) } });
    expect(r.ok(), `${etape} : ${await r.text()}`).toBeTruthy();
  }

  // retour : la cliente rend la noire et garde la blanche
  await page.goto(`/suivi/${number}?t=${encodeURIComponent(access)}`);
  const retour = page.getByRole("region", { name: "Retourner ou échanger une pièce" });
  await expect(retour.getByRole("checkbox", { name: /Le top Evina/ })).toHaveCount(2);
  await retour.getByRole("checkbox", { name: /M · Noir/ }).check();
  await retour.getByLabel(/Je renvoie la pièce non portée/).check();
  await retour.getByRole("button", { name: "Demander le retour" }).click();
  await expect(page.getByRole("region", { name: "Vos retours" })).toContainText("Le top Evina, M · Noir (remboursement)");
  await expect(retour.getByRole("checkbox", { name: /Le top Evina/ })).toHaveCount(1);
  await expect(retour.getByRole("checkbox", { name: /M · Blanc/ })).toBeVisible();
  await expect.poll(() => outbox().some((m) => m.to === email && m.text.includes("Le top Evina en taille M, en noir"))).toBeTruthy();

  await page.goto(`${ATELIER}/retours`);
  await expect(page.locator("li").filter({ hasText: number }).first()).toContainText("Le top Evina, taille M · Noir");
  await page.goto(`${ATELIER}/certificats?commande=${number}`);
  await expect(page.locator("tr").filter({ hasText: number }).filter({ hasText: "(M · Noir)" })).toHaveCount(1);
  // ordinateur portable : les tableaux des certificats, des factures et des clientes tiennent en entier
  // (22/12, le total des factures sortait de l'écran), même avec la police système la plus large
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const rubrique of ["certificats", "factures", "clientes"]) {
    await page.goto(`${ATELIER}/${rubrique}`);
    const depasse = await page.locator(".table-scroll").evaluateAll((ts) => ts.map((t) => t.scrollWidth - t.clientWidth));
    expect(depasse.length, rubrique).toBeGreaterThan(0);
    expect(Math.max(...depasse), `${rubrique} : tableau coupé`).toBeLessThanOrEqual(0);
  }
});
