import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { adminLogin, ATELIER } from "./admin-auth";
import { acceptCookies, test_base, waitForHydration } from "./helpers";

/**
 * Codes promo (demande du 28/12 : « un générateur de codes promo, et voir lesquels sont actifs avec la
 * réduction ») : créer un code dans l'Atelier, l'utiliser comme une cliente, le retrouver avec ce
 * qu'il a donné, puis l'arrêter.
 */
const suffixe = () => Date.now().toString(36).toUpperCase().slice(-6);
const origine = { Origin: test_base() };

async function remplirPanier(api: APIRequestContext, handle: string) {
  const { products } = (await (await api.get(`/api/products?handles=${handle}`)).json()) as { products: { variants: { id: string }[] }[] };
  await api.post("/api/cart", { data: { type: "clear" } });
  const r = await api.post("/api/cart", { data: { type: "add", variantId: products[0].variants[0].id } });
  expect(r.ok()).toBeTruthy();
}
const commander = (api: APIRequestContext, email: string, plus: Record<string, unknown> = {}) =>
  api.post("/api/checkout", { data: { email, firstName: "Claire", lastName: "Essai", address1: "12 rue de la Paix", zip: "75002", city: "Paris", country: "FR", shippingRateId: "fr-colissimo", paymentMethod: "card", testOutcome: "accepted", acceptTerms: true, ...plus } });
const ligneDu = (page: Page, code: string) => page.locator(".promo").filter({ has: page.getByText(code, { exact: true }) });
/** le code est rangé dans ce groupe */
const dansLeGroupe = (page: Page, titre: string, code: string) => expect(page.getByRole("region", { name: titre }).getByText(code, { exact: true })).toBeVisible();

test("générer un code, l'essayer comme une cliente, le retrouver avec ses ventes, l'arrêter", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await adminLogin(page);
  await page.goto(ATELIER);
  await page.getByRole("navigation", { name: "Menu de l’Atelier" }).getByRole("link", { name: "Codes promo" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Codes promo" })).toBeVisible();
  await waitForHydration(page);
  await page.getByRole("button", { name: "Créer un code" }).click();
  const fiche = page.getByRole("form", { name: "Nouveau code" });
  await expect(fiche.getByRole("heading", { name: "Nouveau code" })).toBeFocused();

  // les oublis se disent en mots simples
  await fiche.getByRole("button", { name: "Créer le code" }).click();
  await expect(fiche.getByRole("alert")).toHaveText("Donnez au code au moins 4 lettres ou chiffres.");
  await fiche.getByRole("button", { name: "Générer un code" }).click();
  const code = await fiche.getByLabel("Le code").inputValue();
  expect(code).toMatch(/^AWREA[A-Z0-9]{5}$/);
  await fiche.getByLabel("La réduction", { exact: true }).fill("95");
  await fiche.getByRole("button", { name: "Créer le code" }).click();
  await expect(fiche.getByRole("alert")).toHaveText(/ne dépasse pas 90\s%/);
  await fiche.getByLabel("La réduction", { exact: true }).fill("10");
  // ce que la cliente paiera, avec les vraies pièces
  await expect(fiche.getByText(/^Avec ce code, .+ passe de .+ à .+, .+ passe de .+ à .+\.$/)).toBeVisible();
  await fiche.getByRole("button", { name: "Créer le code" }).click();
  await expect(page.getByRole("status").filter({ hasText: `Le code ${code} est créé.` })).toBeVisible();
  const ligne = ligneDu(page, code);
  await expect(ligne.locator(".promo__reduction")).toHaveText(/^10\s%$/);
  await dansLeGroupe(page, "Actifs", code);
  await expect(ligne.getByText("Sans date de fin, une fois par cliente")).toBeVisible();
  await expect(ligne.getByText("Pas encore utilisé")).toBeVisible();

  // la cliente, sur un autre appareil : le code tapé en minuscules, dans le panier
  const cliente = await browser.newContext({ baseURL: test_base() });
  const site = await cliente.newPage();
  await acceptCookies(site);
  await remplirPanier(site.request, "robe-odessa");
  await site.goto("/boutique");
  await waitForHydration(site);
  await site.locator(".site-header__cart").first().click();
  const panier = site.getByRole("dialog", { name: /panier/i });
  await panier.getByText("Code avantage ou carte cadeau").click();
  await panier.getByLabel("Code avantage", { exact: true }).fill(code.toLowerCase());
  await panier.getByLabel("Code avantage", { exact: true }).press("Enter");
  await expect(panier.locator(".totals dt").filter({ hasText: new RegExp(`^Code ${code}, 10\\s%$`) })).toBeVisible();
  const panierLu = (await (await site.request.get("/api/cart")).json()).cart as { subtotal: number; total: number; discount: { amount: number } };
  expect(panierLu.discount.amount).toBe(Math.round(panierLu.subtotal / 10));
  expect(panierLu.total).toBe(panierLu.subtotal - panierLu.discount.amount);
  // en anglais, la ligne se dit en anglais
  const anglais = (await (await site.request.get("/api/cart?langue=en")).json()).cart as { discount: { label: string } };
  expect(anglais.discount.label).toBe(`Code ${code}, 10% off`);

  // la commande retire exactement ce qui était affiché
  const email = `promo.${suffixe().toLowerCase()}@exemple.fr`;
  const payee = await commander(site.request, email, { remiseAffichee: panierLu.discount.amount });
  expect(payee.ok(), await payee.text()).toBeTruthy();
  const { number, token } = (await payee.json()) as { number: string; token: string };
  await site.goto(`/commande/confirmation?n=${encodeURIComponent(number)}&t=${encodeURIComponent(token)}`);
  await expect(site.locator(".confirmation .totals dt").filter({ hasText: `Code ${code}` })).toBeVisible();

  // une seule fois par cliente : la même adresse est refusée, le code quitte son panier
  await remplirPanier(site.request, "robe-odessa");
  expect((await site.request.post("/api/cart", { data: { type: "discount", code } })).ok()).toBeTruthy();
  const seconde = await commander(site.request, email.replace("@", "+bis@"));
  expect(seconde.status()).toBe(409);
  expect(((await seconde.json()) as { error: string }).error).toMatch(/a déjà servi avec cette adresse/);
  expect(((await (await site.request.get("/api/cart")).json()).cart as { discount: unknown }).discount).toBeNull();

  // l'Atelier montre ce que le code a donné ; un code qui a servi ne se supprime plus, il s'arrête
  await page.reload();
  await waitForHydration(page);
  await expect(ligne.getByText(/^1 commande, .+ de ventes, .+ de réduction$/)).toBeVisible();
  await expect(ligne.getByRole("button", { name: "Supprimer" })).toHaveCount(0);
  const refus = await page.request.post(`${ATELIER}/api/promotions`, { data: { action: "supprimer", code }, headers: origine });
  expect(refus.status()).toBe(409);
  // un panier qui porte le code au moment où il s'arrête : la commande le dit avant de payer
  expect((await site.request.post("/api/cart", { data: { type: "discount", code } })).ok()).toBeTruthy();
  await ligne.getByRole("button", { name: "Arrêter" }).click();
  await expect(ligne.getByText("Arrêté", { exact: true })).toBeVisible();
  const arrete = await commander(site.request, `autre.${email}`, { remiseAffichee: panierLu.discount.amount });
  expect(arrete.status()).toBe(409);
  expect(((await arrete.json()) as { error: string }).error).toMatch(/n’est plus valable/);
  const essai = await site.request.post("/api/cart", { data: { type: "discount", code } });
  expect(((await essai.json()) as { error: string }).error).toBe("Ce code n’est plus valable.");
  await ligne.getByRole("button", { name: "Remettre en route" }).click();
  await dansLeGroupe(page, "Actifs", code);
  await cliente.close();
});

test("en euros, dès un achat minimum, une seule commande en tout ; modifier puis supprimer", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await adminLogin(page);
  await page.goto(`${ATELIER}/promotions`);
  await waitForHydration(page);
  const code = `HIVER${suffixe()}`;
  await page.getByRole("button", { name: "Créer un code" }).click();
  const fiche = page.getByRole("form", { name: "Nouveau code" });
  await fiche.getByLabel("Le code").fill(` hiver-${code.slice(5).toLowerCase()} `);
  await fiche.getByRole("button", { name: "En €" }).click();
  await fiche.getByLabel("La réduction", { exact: true }).fill("100");
  // une réduction plus grande que le prix d'une pièce se voit avant d'être créée
  await expect(fiche.getByText(/ne coûterait plus que 1\s€/)).toBeVisible();
  await fiche.getByText("Plus de réglages", { exact: true }).click();
  await fiche.getByLabel("Achat minimum, en euros").fill("200");
  await expect(fiche.getByText(/ne coûterait plus que/)).toHaveCount(0);
  await fiche.getByLabel("Nombre de commandes au plus").fill("1");
  await fiche.getByLabel("Note pour vous").fill("Pour l’essai");
  await fiche.getByRole("button", { name: "Créer le code" }).click();
  const ligne = ligneDu(page, code);
  await expect(ligne.locator(".promo__reduction")).toHaveText(/^100\s€$/);
  await expect(ligne.getByText(/^Sans date de fin, dès 200\s€ d’achat, une seule commande en tout$/)).toBeVisible();
  await expect(ligne.getByText(/^Votre note\s: Pour l’essai$/)).toBeVisible();
  // le même nom ne se crée pas deux fois
  const double = await page.request.post(`${ATELIER}/api/promotions`, { data: { action: "creer", fiche: { code, type: "pourcentage", valeur: 5, uneFois: true } }, headers: origine });
  expect(double.status()).toBe(409);

  const cliente = await browser.newContext({ baseURL: test_base() });
  const api = cliente.request;
  await remplirPanier(api, "top-evina");
  const petit = await api.post("/api/cart", { data: { type: "discount", code } });
  expect(petit.status()).toBe(422);
  expect(((await petit.json()) as { error: string }).error).toMatch(/^Ce code s’applique dès 200\s€ d’achat\.$/);
  await remplirPanier(api, "robe-aria");
  expect((await api.post("/api/cart", { data: { type: "discount", code } })).ok()).toBeTruthy();
  expect((await commander(api, `hiver.${suffixe().toLowerCase()}@exemple.fr`)).ok()).toBeTruthy();
  // la seule utilisation est prise : une autre cliente ne l'a plus
  await remplirPanier(api, "robe-aria");
  expect(((await (await api.post("/api/cart", { data: { type: "discount", code } })).json()) as { error: string }).error).toBe("Ce code n’est plus valable.");
  await cliente.close();

  // un autre code, jamais utilisé : se modifie, puis se supprime après confirmation
  const neuf = `NEUF${suffixe()}`;
  expect((await page.request.post(`${ATELIER}/api/promotions`, { data: { action: "creer", fiche: { code: neuf, type: "pourcentage", valeur: 15, debut: "2099-01-02", uneFois: true } }, headers: origine })).ok()).toBeTruthy();
  await page.reload();
  await waitForHydration(page);
  await expect(ligneDu(page, code).getByText("Épuisé", { exact: true })).toBeVisible();
  await dansLeGroupe(page, "À venir", neuf);
  await ligneDu(page, neuf).getByRole("button", { name: "Modifier" }).click();
  const change = page.getByRole("form", { name: `Modifier ${neuf}` });
  await change.getByLabel("Premier jour").fill("");
  await change.getByLabel("La réduction", { exact: true }).fill("20");
  await change.getByRole("button", { name: "Enregistrer" }).click();
  await expect(ligneDu(page, neuf).locator(".promo__reduction")).toHaveText(/^20\s%$/);
  await dansLeGroupe(page, "Actifs", neuf);
  await ligneDu(page, neuf).getByRole("button", { name: "Supprimer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer le code" }).click();
  await expect(ligneDu(page, neuf)).toHaveCount(0);
});

test("les codes restent dans l'Atelier : route fermée au public, rien d'annoncé sur le site", async ({ page }) => {
  const r = await page.request.post(`${ATELIER}/api/promotions`, { data: { action: "creer", fiche: { code: "PIRATE90", type: "pourcentage", valeur: 90, uneFois: false } }, headers: origine });
  expect(r.status()).toBe(404); // sans session, l’adresse n’existe pas
  await acceptCookies(page);
  await page.goto("/");
  await expect(page.getByText(/code promo/i)).toHaveCount(0);
});
