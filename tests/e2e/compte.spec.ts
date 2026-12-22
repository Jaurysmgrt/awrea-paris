import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import { acceptCookies, waitForHydration } from "./helpers";

/** Création du compte par code e-mail (mode démonstration : le code s'affiche à l'écran). */
async function signUp(page: Page, email: string) {
  await page.goto("/compte");
  await page.getByRole("radio", { name: "Créer un compte" }).click();
  await page.locator("#login-email").fill(email);
  // CGU obligatoires pour créer le compte
  await page.locator('input[name="terms"]').check();
  await page.getByRole("button", { name: "Recevoir mon code" }).click();
  const code = (await page.locator(".notice strong").textContent())!.trim();
  // « Valider » jamais grisé : sans code, le message de la Maison sous le champ (08/12)
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByText("Indiquez les six chiffres du code reçu par e-mail.")).toBeVisible();
  await page.getByLabel("Code reçu par e-mail").fill(code);
  await expect(page.getByText("Indiquez les six chiffres du code reçu par e-mail.")).toHaveCount(0);
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByRole("heading", { name: /Bonjour/ })).toBeVisible();
}

/** Base clientes (mode démonstration) : création de compte, commandes et leur confection, préférences, RGPD. */
test.describe("Compte client", () => {
  test("création par code e-mail, tailles, adresse, préférences, partage, export et suppression", async ({ page }) => {
    await acceptCookies(page);
    const email = `cliente.${Date.now().toString(36)}@exemple.fr`;
    await signUp(page, email);

    await page.getByRole("tab", { name: "Mes tailles" }).click();
    await page.getByLabel("Robes").selectOption("S");
    await page.getByLabel("Tour de taille").fill("66");
    await page.getByRole("button", { name: "Enregistrer mes tailles" }).click();
    await expect(page.getByText("Vos tailles sont enregistrées.")).toBeVisible();

    await page.getByRole("tab", { name: "Adresses" }).click();
    await page.getByRole("button", { name: "Ajouter une adresse" }).click();
    await page.getByLabel("Prénom").fill("Claire");
    await page.getByLabel("Nom", { exact: true }).fill("Durand");
    await page.getByLabel("Adresse", { exact: true }).fill("12 rue de la Paix");
    await page.getByLabel("Code postal").fill("75002");
    await page.getByLabel("Ville").fill("Paris");
    await page.getByRole("button", { name: "Enregistrer l’adresse" }).click();
    await expect(page.getByText("12 rue de la Paix")).toBeVisible();

    await page.getByRole("tab", { name: "Profil et préférences" }).click();
    await page.getByRole("switch", { name: "Le Cercle Awrea" }).check();
    await expect(page.getByText("C’est enregistré.")).toBeVisible();

    // plus de liste d'attente ni d'alerte de retour en stock : les envies seulement
    await page.getByRole("tab", { name: /Mes envies/ }).click();
    await expect(page.getByText(/retour en stock/i)).toHaveCount(0);
    await page.getByRole("button", { name: "Partager ma liste" }).click();
    const share = await page.getByLabel("Lien de partage").inputValue();
    expect(share).toMatch(/\/liste-envies\/partagee\/[A-Za-z0-9_-]+$/);
    const shared = await page.request.get(new URL(share).pathname);
    expect(shared.status()).toBe(200);

    await page.getByRole("tab", { name: "Mes données" }).click();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Télécharger mes données" }).click()]);
    const data = JSON.parse(fs.readFileSync((await dl.path())!, "utf8"));
    expect(data.profile.email).toBe(email);
    expect(data.profile.sizes.robe).toBe("S");
    expect(data.profile.termsVersion).toBeTruthy();
    expect(data.addresses).toHaveLength(1);

    await page.getByLabel("Pour confirmer, saisissez SUPPRIMER").fill("SUPPRIMER");
    await page.getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page.getByText("Votre compte a été supprimé")).toBeVisible();
    expect((await (await page.request.get("/api/account")).json()).user).toBeNull();
    // le lien de partage ne fonctionne plus
    expect((await page.request.get(new URL(share).pathname)).status()).toBe(404);
  });

  test("commandes : la frise de la confection, l’étape en cours et la fin de confection prévue", async ({ page }) => {
    await acceptCookies(page);
    const email = `frise.${Date.now().toString(36)}@exemple.fr`;
    // une commande passée sans compte, puis le compte ouvert avec la même adresse
    const products = (await (await page.request.get("/api/products?handles=body-aura")).json()).products as { variants: { id: string }[] }[];
    expect((await page.request.post("/api/cart", { data: { type: "clear" } })).ok()).toBeTruthy();
    expect((await page.request.post("/api/cart", { data: { type: "add", variantId: products[0].variants[0].id } })).ok()).toBeTruthy();
    const res = await page.request.post("/api/checkout", {
      data: { email, firstName: "Iris", lastName: "Essai", address1: "12 rue de la Paix", zip: "75002", city: "Paris", country: "FR", shippingRateId: "fr-colissimo", paymentMethod: "card", testOutcome: "accepted", acceptTerms: true },
    });
    expect(res.ok(), await res.text()).toBeTruthy();
    const { number } = (await res.json()) as { number: string };

    await signUp(page, email);
    await expect(page.getByRole("tab", { name: /Commandes/ })).toHaveAttribute("aria-selected", "true");
    const stages = page.getByRole("list", { name: `Étapes de la commande ${number}` });
    await expect(stages.getByRole("listitem")).toHaveCount(5);
    await expect(stages.getByRole("listitem")).toHaveText([/Commande reçue/, /En confection/, /Prête/, /Expédiée/, /Livrée/]);
    // l'étape en cours est annoncée, datée ; la fin de confection prévue suit le délai de la pièce
    await expect(stages.locator('[aria-current="step"]')).toContainText("Commande reçue");
    await expect(stages.locator('[aria-current="step"]')).toContainText("étape en cours");
    await expect(stages.locator('[aria-current="step"] time')).toHaveCount(1);
    await expect(page.locator(".order").filter({ hasText: number }).getByText(/Fin de confection prévue (entre )?le/)).toBeVisible();
  });

  test("« Recevoir mon code » à vide : les messages de la Maison, jamais la bulle du navigateur", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/compte");
    await waitForHydration(page);
    await page.getByRole("radio", { name: "Créer un compte" }).click();
    await page.getByRole("button", { name: "Recevoir mon code" }).click();
    await expect(page.locator("#login-email")).toBeFocused();
    await expect(page.getByText("Indiquez une adresse e-mail complète, par exemple prenom@exemple.fr.")).toBeVisible();
    await expect(page.getByText("Cochez cette case pour accepter les conditions générales d’utilisation.")).toBeVisible();
    await page.locator("#login-email").fill("pas-une-adresse");
    await page.locator('input[name="terms"]').check();
    await page.getByRole("button", { name: "Recevoir mon code" }).click();
    await expect(page.getByText("Indiquez une adresse e-mail complète, par exemple prenom@exemple.fr.")).toBeVisible();
    await expect(page.getByText("Cochez cette case pour accepter les conditions générales d’utilisation.")).toHaveCount(0);
  });

  test("sur ordinateur, la connexion se tient au centre, sous le titre « Mon compte » (08/12)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await acceptCookies(page);
    await page.goto("/compte");
    await waitForHydration(page);
    const titre = (await page.getByRole("heading", { level: 1, name: "Mon compte" }).boundingBox())!;
    const bloc = (await page.locator(".account-login").boundingBox())!;
    expect(Math.abs(bloc.x + bloc.width / 2 - (titre.x + titre.width / 2)), "bloc de connexion centré sous le titre").toBeLessThan(2);
  });

  test("cases à cocher rondes, pleines et cochées une fois choisies, jamais carrées (08/12)", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/compte");
    await waitForHydration(page);
    await page.getByRole("radio", { name: "Créer un compte" }).click();
    const cgu = page.locator('input[name="terms"]');
    const rond = () =>
      cgu.evaluate((el) => {
        const avant = getComputedStyle(el, "::before");
        return { rayon: parseFloat(avant.borderTopLeftRadius), largeur: parseFloat(avant.width), fond: avant.backgroundColor, coche: getComputedStyle(el, "::after").opacity };
      });
    const vide = await rond();
    expect(vide.rayon, "un rond, pas un carré").toBeGreaterThanOrEqual(vide.largeur / 2);
    expect(vide.coche).toBe("0");
    await cgu.check();
    // le rond se remplit et la coche paraît en un fondu court : on attend sa fin
    await expect.poll(async () => (await rond()).coche).toBe("1");
    expect((await rond()).fond, "cochée, le rond se remplit").not.toBe(vide.fond);
  });

  test("sur téléphone, toutes les rubriques du compte sont à l’écran", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await acceptCookies(page);
    await signUp(page, `rubriques.${Date.now().toString(36)}@exemple.fr`);
    for (const tab of await page.getByRole("tab").all()) {
      const b = (await tab.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(360);
    }
  });

  test("liste d’envies : chaque pièce se retire, la liste vide parle du cœur « Garder »", async ({ page }) => {
    await acceptCookies(page);
    await page.addInitScript(() => localStorage.setItem("awrea_wishlist", JSON.stringify(["robe-odessa"])));
    await page.goto("/liste-envies");
    await waitForHydration(page);
    await expect(page.getByRole("link", { name: "La robe Odessa" }).first()).toBeVisible();
    await page.getByRole("button", { name: /Retirer de la liste d’envies\s: La robe Odessa/ }).click();
    await expect(page.getByText(/Touchez le cœur «\sGarder\s»/)).toBeVisible();
  });

  test("liste d’envies : « Ajouter au panier » jamais grisé, il demande la taille oubliée (08/12)", async ({ page }) => {
    await acceptCookies(page);
    await page.addInitScript(() => localStorage.setItem("awrea_wishlist", JSON.stringify(["robe-odessa"])));
    await page.goto("/liste-envies");
    await waitForHydration(page);
    const ajout = page.locator(".quick-add").first().getByRole("button", { name: "Ajouter au panier" });
    await expect(ajout).toBeEnabled();
    expect(await ajout.evaluate((b) => getComputedStyle(b).opacity)).toBe("1");
    await ajout.click();
    await expect(page.locator(".quick-add").first().getByText("Merci de choisir une taille.")).toBeVisible();
    await expect(page.locator(".quick-add").first().locator(".size-picker input").first()).toBeFocused();
    await expect(page.locator("dialog.drawer")).toBeHidden();
    // une taille choisie efface le rappel ; l'ajout ouvre le panier
    await page.locator(".quick-add").first().locator(".chip").first().click();
    await expect(page.getByText("Merci de choisir une taille.")).toHaveCount(0);
    await ajout.click();
    await expect(page.locator("dialog.drawer")).toBeVisible();
  });

  // 22/12 : le bouton Google menait à une page d'erreur de Supabase (« provider is not enabled »)
  test("Google et Apple : proposés seulement quand la connexion est activée", async ({ page }) => {
    await acceptCookies(page);
    // connexion non activée : aucun bouton, et un ancien lien revient au compte avec un message
    await page.goto("/compte");
    await expect(page.locator("#login-email")).toBeVisible();
    await expect(page.getByRole("button", { name: /Continuer avec/ })).toHaveCount(0);
    await page.goto("/api/account/oauth/google?next=/compte");
    await expect(page).toHaveURL(/\/compte\?connexion=google-indisponible$/);
    await expect(page.locator(".account-login").getByRole("alert")).toHaveText(/pas disponible pour le moment/);

    // Google activé : un seul bouton, à la largeur de celui du code
    await page.route("**/api/account", (r) => r.fulfill({ json: { user: null, mode: "supabase", fournisseurs: ["google"] } }));
    let parti = "";
    await page.route("**/api/account/oauth/**", (r) => {
      parti = new URL(r.request().url()).pathname + new URL(r.request().url()).search;
      return r.fulfill({ body: "ok" });
    });
    await page.goto("/compte");
    const google = page.getByRole("button", { name: "Continuer avec Google" });
    await expect(google).toBeVisible();
    await expect(page.getByRole("button", { name: "Continuer avec Apple" })).toHaveCount(0);
    const largeur = async (l: ReturnType<Page["getByRole"]>) => Math.round((await l.boundingBox())!.width);
    expect(await largeur(google)).toBe(await largeur(page.getByRole("button", { name: "Recevoir mon code" })));
    // création (22/12, « rien ne se passe ») : il part toujours ; la case cochée voyage avec lui
    await page.getByRole("radio", { name: "Créer un compte" }).click();
    await google.click();
    await expect.poll(() => parti).toBe("/api/account/oauth/google?next=/compte");
    await page.goto("/compte");
    await page.getByRole("radio", { name: "Créer un compte" }).click();
    await page.locator('input[name="terms"]').check();
    await google.click();
    await expect.poll(() => parti).toBe("/api/account/oauth/google?next=/compte&cgu=1");
  });

  test("Google : le bouton dit qu’il s’ouvre, et les conditions se demandent au retour", async ({ page }) => {
    await acceptCookies(page);
    let compte: object = { user: null, mode: "supabase", fournisseurs: ["google"] };
    await page.route("**/api/account", (r) => r.fulfill({ json: compte }));
    // réponse vide (204) : le navigateur garde la page, comme pendant l'attente de Google
    await page.route("**/api/account/oauth/**", (r) => r.fulfill({ status: 204 }));
    await page.goto("/compte");
    await page.getByRole("radio", { name: "Créer un compte" }).click();
    await page.getByRole("button", { name: "Continuer avec Google" }).click();
    const ouverture = page.getByRole("button", { name: "Ouverture de Google…" });
    await expect(ouverture).toHaveAttribute("aria-busy", "true");
    expect(await ouverture.evaluate((b) => getComputedStyle(b).opacity)).toBe("1");
    // page retrouvée par « Précédent » : le bouton reprend son nom
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    await expect(page.getByRole("button", { name: "Continuer avec Google" })).toBeVisible();
    // retour de Google sans les conditions acceptées : l'espace les demande avant de s'ouvrir
    compte = { user: { id: "1", email: "cliente@exemple.fr" }, mode: "supabase", needsTerms: true };
    await page.goto("/compte");
    await expect(page.getByRole("heading", { name: "Avant de continuer" })).toBeVisible();
    // au centre, sous le titre, comme la connexion
    const cadre = (await page.locator("form.account-login").boundingBox())!;
    expect(Math.abs(cadre.x + cadre.width / 2 - (await page.evaluate(() => document.documentElement.clientWidth / 2)))).toBeLessThan(2);
    const accepter = page.waitForRequest((r) => r.url().endsWith("/api/account/profile") && r.method() === "PATCH");
    await page.route("**/api/account/profile", (r) => r.fulfill({ json: { ok: true } }));
    await page.getByRole("button", { name: "Accepter et continuer" }).click();
    await expect(page.getByText("Cochez cette case pour accepter les conditions générales d’utilisation.")).toBeVisible();
    await page.locator('input[name="terms"]').check();
    await page.getByRole("button", { name: "Accepter et continuer" }).click();
    expect((await accepter).postDataJSON()).toEqual({ acceptTerms: true });
  });

  test("création refusée sans acceptation des CGU ; connexion refusée pour une adresse inconnue", async ({ request }) => {
    const r1 = await request.post("/api/account/login", { data: { email: "sans.cgu@exemple.fr", mode: "signup", terms: false } });
    expect(r1.status()).toBe(400);
    const r2 = await request.post("/api/account/login", { data: { email: `inconnue.${Date.now()}@exemple.fr`, mode: "login" } });
    expect(r2.status()).toBe(404);
    const r3 = await request.get("/api/account/export");
    expect(r3.status()).toBe(401);
    // les listes d'attente n'existent plus
    expect((await request.post("/api/waitlist", { data: { email: "a@exemple.fr", handle: "body-aura" } })).status()).toBe(404);
    expect((await request.delete("/api/account/waitlist?id=x")).status()).toBe(404);
  });
});
