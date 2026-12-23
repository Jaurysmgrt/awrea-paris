import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import { acceptCookies, ipUnique, signUp, waitForHydration } from "./helpers";

/** Base clientes (mode démonstration) : création de compte, commandes et leur confection, préférences, RGPD. */
test.describe("Compte client", () => {
  test("création : le compte est dit créé, puis coordonnées, adresse, tailles, préférences, partage, export et suppression", async ({ page }) => {
    await acceptCookies(page);
    await page.addInitScript(() => localStorage.setItem("awrea_wishlist", JSON.stringify(["robe-odessa"])));
    const email = `cliente.${Date.now().toString(36)}@exemple.fr`;
    await signUp(page, email);

    // 23/12 (« on ne sait pas vraiment quand on crée un compte ») : le titre est à l'écran, sous l'en-tête, avec le curseur
    const titre = page.getByRole("heading", { level: 2, name: "Votre compte est créé" });
    await expect(titre).toBeFocused();
    await expect(titre).toBeInViewport({ ratio: 1 });
    const [sous, bas] = await Promise.all([titre.boundingBox(), page.locator(".site-header").boundingBox()]);
    expect(sous!.y, "titre sous l'en-tête").toBeGreaterThanOrEqual(bas!.y + bas!.height - 1);

    // sans commande, l'espace s'ouvre sur les informations, qui disent ce qu'il leur manque
    const infos = page.getByRole("tab", { name: /Mes informations/ });
    await expect(infos).toHaveAttribute("aria-selected", "true");
    await expect(infos).toContainText("À compléter");
    await page.getByLabel("Prénom").fill("Claire");
    await page.getByLabel("Nom", { exact: true }).fill("Durand");
    const enregistrer = page.getByRole("button", { name: "Enregistrer", exact: true });
    // anniversaire : un seul champ, qui se met en forme et s'écrit en toutes lettres (23/12)
    const anniversaire = page.getByLabel(/^Anniversaire/);
    await anniversaire.pressSequentially("31");
    await enregistrer.click();
    await expect(page.getByText("Indiquez le jour et le mois, par exemple 17 / 09.")).toBeVisible();
    await expect(anniversaire).toBeFocused();
    await anniversaire.press("End");
    await anniversaire.pressSequentially("04");
    await expect(page.getByText("Cette date n’existe pas. Vérifiez le jour et le mois.")).toBeVisible();
    await anniversaire.fill("");
    await anniversaire.pressSequentially("1704");
    await expect(anniversaire).toHaveValue("17 / 04");
    await expect(page.locator(".anniversaire__jour")).toHaveText("17 avril");
    await enregistrer.click();
    await expect(page.getByText("C’est enregistré.")).toBeVisible();
    await expect(infos).toContainText("Adresse à ajouter");

    // l'adresse reprend le nom, dit ses champs oubliés, puis reste quand on change de rubrique
    await page.getByRole("button", { name: "Ajouter une adresse" }).click();
    const adresse = page.locator("#adresses form");
    await expect(adresse.getByLabel("Prénom")).toHaveValue("Claire");
    await expect(adresse.getByLabel("Adresse", { exact: true })).toBeFocused();
    await adresse.getByRole("button", { name: "Enregistrer l’adresse" }).click();
    await expect(adresse.locator(".field__error")).toHaveText(["Indiquez le numéro et la rue.", "Indiquez le code postal.", "Indiquez la ville."]);
    await adresse.getByLabel("Adresse", { exact: true }).fill("12 rue de la Paix");
    await adresse.getByLabel("Code postal").fill("75002");
    await adresse.getByLabel("Ville").fill("Paris");
    await adresse.getByRole("button", { name: "Enregistrer l’adresse" }).click();
    await expect(page.getByText("Votre adresse est enregistrée.")).toBeVisible();
    await expect(page.getByText("12 rue de la Paix")).toBeVisible();

    const tailles = page.getByRole("tab", { name: /Mes tailles/ });
    await tailles.click();
    await page.getByLabel("Robes").selectOption("S");
    await page.getByLabel("Tour de taille").fill("660");
    await page.getByRole("button", { name: "Enregistrer mes tailles" }).click();
    await expect(page.getByText("Indiquez vos mesures en centimètres, entre 40 et 220.")).toBeVisible();
    await page.getByLabel("Tour de taille").fill("66");
    await page.getByRole("button", { name: "Enregistrer mes tailles" }).click();
    await expect(page.getByText("Vos tailles sont enregistrées.")).toBeVisible();
    await expect(tailles).toContainText("Robe S");
    await infos.click();
    await expect(page.getByText("12 rue de la Paix")).toBeVisible();
    await expect(page.getByLabel(/^Anniversaire/)).toHaveValue("17 / 04");

    await page.getByRole("tab", { name: /Préférences et données/ }).click();
    await page.getByRole("switch", { name: "Le Cercle Awrea" }).check();
    await expect(page.getByText("C’est enregistré.")).toBeVisible();

    // plus de liste d'attente ni d'alerte de retour en stock : les envies seulement
    await page.getByRole("tab", { name: /Mes envies/ }).click();
    await expect(page.getByText("1 pièce gardée.")).toBeVisible();
    await expect(page.getByText(/retour en stock/i)).toHaveCount(0);
    await page.getByRole("button", { name: "Créer un lien" }).click();
    const share = await page.getByLabel("Lien de partage").inputValue();
    expect(share).toMatch(/\/liste-envies\/partagee\/[A-Za-z0-9_-]+$/);
    const shared = await page.request.get(new URL(share).pathname);
    expect(shared.status()).toBe(200);

    // la création se dit une fois ; ensuite, l'espace salue, et un lien mène droit à une partie d'une rubrique
    await page.goto("/compte#donnees");
    await page.reload();
    await expect(page.getByRole("heading", { level: 2, name: "Bonjour, Claire" })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Préférences et données/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "Mes données" })).toBeInViewport();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Télécharger mes données" }).click()]);
    const data = JSON.parse(fs.readFileSync((await dl.path())!, "utf8"));
    expect(data.profile.email).toBe(email);
    expect(data.profile.birthday).toBe("17 avril");
    expect(data.profile.sizes.robe).toBe("S");
    expect(data.profile.termsVersion).toBeTruthy();
    expect(data.addresses).toHaveLength(1);
    expect(data.addresses[0].isDefault).toBe(true);

    await page.locator("summary", { hasText: "Supprimer mon compte" }).click();
    await page.getByLabel("Pour confirmer, saisissez SUPPRIMER").fill("SUPPRIMER");
    await page.getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page.getByText("Votre compte a été supprimé")).toBeVisible();
    expect((await (await page.request.get("/api/account")).json()).user).toBeNull();
    // le lien de partage ne fonctionne plus
    expect((await page.request.get(new URL(share).pathname)).status()).toBe(404);
  });

  test("en-tête : le prénom de la cliente connectée, partout sur le site, jusqu’à la déconnexion (23/12)", async ({ page }) => {
    await acceptCookies(page);
    await signUp(page, `entete.${Date.now().toString(36)}@exemple.fr`);
    const compte = page.locator(".site-header__account");
    const rempli = () => compte.locator("svg").getAttribute("fill");
    expect(await rempli()).toBe("currentColor");
    await page.getByRole("tab", { name: /Mes informations/ }).click();
    await page.getByLabel("Prénom").fill("Claire");
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(compte).toHaveAccessibleName("Bonjour, Claire, votre compte");
    // sur une autre page, et après un rechargement
    await page.goto("/faq");
    await expect(compte).toHaveAccessibleName("Bonjour, Claire, votre compte");
    expect(await rempli()).toBe("currentColor");
    const large = page.viewportSize()!.width >= 1440;
    await page.setViewportSize({ width: 1440, height: 810 });
    await expect(compte.getByText("Claire", { exact: true })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 760 });
    await expect(compte.getByText("Claire", { exact: true })).toBeHidden();
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.locator("#site-menu").getByRole("link", { name: /^Bonjour, Claire/ })).toBeVisible();
    await page.keyboard.press("Escape");
    if (large) await page.setViewportSize({ width: 1440, height: 900 });
    // déconnectée : l’icône redevient un simple trait
    await page.goto("/compte");
    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(compte).toHaveAccessibleName("Compte");
    expect(await rempli()).toBe("none");
    await page.goto("/faq");
    await expect(compte).toHaveAccessibleName("Compte");
  });

  test("déconnexion : l’entrée revient entière, et l’on se reconnecte", async ({ page }) => {
    await acceptCookies(page);
    const email = `retour.${Date.now().toString(36)}@exemple.fr`;
    await signUp(page, email);
    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(page.getByRole("radio", { name: "Se connecter" })).toBeChecked();
    await page.locator("#login-email").fill(email);
    await page.getByRole("button", { name: "Recevoir mon code" }).click();
    const code = (await page.locator(".notice strong").textContent())!.trim();
    await page.getByLabel("Code reçu par e-mail").fill(code);
    await page.getByRole("button", { name: "Me connecter" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Bonjour" })).toBeVisible();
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
    // une commande existe : l'espace s'ouvre sur elle
    await expect(page.getByRole("tab", { name: /Mes commandes/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tab", { name: /Mes commandes/ })).toContainText("1 commande");
    const stages = page.getByRole("list", { name: `Étapes de la commande ${number}` });
    await expect(stages.getByRole("listitem")).toHaveCount(5);
    await expect(stages.getByRole("listitem")).toHaveText([/Commande reçue/, /En confection/, /Prête/, /Expédiée/, /Livrée/]);
    // l'étape en cours est annoncée, datée ; la fin de confection prévue suit le délai de la pièce
    await expect(stages.locator('[aria-current="step"]')).toContainText("Commande reçue");
    await expect(stages.locator('[aria-current="step"]')).toContainText("étape en cours");
    await expect(stages.locator('[aria-current="step"] time')).toHaveCount(1);
    await expect(page.locator(".order").filter({ hasText: number }).getByText(/Fin de confection prévue (entre )?le/)).toBeVisible();
  });

  test("« Recevoir mon code », puis « Créer mon compte », à vide : les messages de la Maison, jamais la bulle du navigateur", async ({ page }) => {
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
    // l'étape du code : le bouton n'est jamais grisé, il dit ce qui manque (08/12)
    await page.locator("#login-email").fill(`vide.${Date.now().toString(36)}@exemple.fr`);
    await page.getByRole("button", { name: "Recevoir mon code" }).click();
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page.getByText("Indiquez les six chiffres du code reçu par e-mail.")).toBeVisible();
    await page.getByLabel("Code reçu par e-mail").fill("1");
    await expect(page.getByText("Indiquez les six chiffres du code reçu par e-mail.")).toHaveCount(0);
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
    await expect(page.locator(".quick-add").first().getByText(/Choisissez votre taille\s: la pièce s’ajoute aussitôt à votre panier\./)).toBeVisible();
    await expect(page.locator(".quick-add").first().locator(".size-picker input").first()).toBeFocused();
    await expect(page.locator("dialog.drawer")).toBeHidden();
    // 23/12 : la taille touchée efface le rappel et ajoute la pièce, le panier s'ouvre
    await page.locator(".quick-add").first().locator(".chip").first().click();
    await expect(page.locator("dialog.drawer .cart-line__title", { hasText: "La robe Odessa" })).toBeVisible();
    await expect(page.locator(".quick-add").first().getByText(/Choisissez votre taille/)).toHaveCount(0);
  });

  // 22/12 : le bouton Google menait à une page d'erreur de Supabase (« provider is not enabled »)
  test("Google et Apple : proposés seulement quand la connexion est activée", async ({ page }) => {
    await acceptCookies(page);
    // connexion non activée : aucun bouton, et un ancien lien revient au compte avec un message
    await page.goto("/compte");
    await expect(page.locator("#login-email")).toBeVisible();
    await expect(page.getByRole("button", { name: /avec Google|avec Apple/ })).toHaveCount(0);
    await page.goto("/api/account/oauth/google?next=/compte");
    await expect(page).toHaveURL(/\/compte\?connexion=google-indisponible$/);
    await expect(page.locator(".account-login").getByRole("alert")).toHaveText(/pas disponible pour le moment/);

    // Google activé : un seul bouton, à la largeur de celui du code, et il dit ce qu'il fait
    await page.route("**/api/account", (r) => r.fulfill({ json: { user: null, mode: "supabase", fournisseurs: ["google"], codeParEmail: true } }));
    let parti = "";
    await page.route("**/api/account/oauth/**", (r) => {
      parti = new URL(r.request().url()).pathname + new URL(r.request().url()).search;
      return r.fulfill({ body: "ok" });
    });
    await page.goto("/compte");
    const google = page.getByRole("button", { name: "Se connecter avec Google" });
    await expect(google).toBeVisible();
    await expect(page.getByRole("button", { name: /avec Apple/ })).toHaveCount(0);
    const largeur = async (l: ReturnType<Page["getByRole"]>) => Math.round((await l.boundingBox())!.width);
    expect(await largeur(google)).toBe(await largeur(page.getByRole("button", { name: "Recevoir mon code" })));
    // création (22/12, « rien ne se passe ») : il part toujours ; la case cochée voyage avec lui
    const creer = page.getByRole("button", { name: "Créer mon compte avec Google" });
    await page.getByRole("radio", { name: "Créer un compte" }).click();
    await creer.click();
    await expect.poll(() => parti).toBe("/api/account/oauth/google?next=/compte");
    await page.goto("/compte");
    await page.getByRole("radio", { name: "Créer un compte" }).click();
    await page.locator('input[name="terms"]').check();
    await creer.click();
    await expect.poll(() => parti).toBe("/api/account/oauth/google?next=/compte&cgu=1");
  });

  // 23/12 : sans nom de domaine, le code n'arrive chez aucune cliente ; un formulaire sans issue ne s'affiche pas
  test("tant que le code par e-mail ne peut pas arriver, l’entrée ne propose que Google", async ({ page }) => {
    await acceptCookies(page);
    await page.route("**/api/account", (r) => r.fulfill({ json: { user: null, mode: "supabase", fournisseurs: ["google"], codeParEmail: false } }));
    await page.goto("/compte");
    await expect(page.getByRole("button", { name: "Se connecter avec Google" })).toBeVisible();
    await expect(page.locator("#login-email")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Recevoir mon code" })).toHaveCount(0);
    // un retour manqué se dit quand même, au-dessus du bouton
    await page.goto("/compte?connexion=echec");
    await expect(page.locator(".account-login").getByRole("alert")).toHaveText("La connexion n’a pas abouti. Merci de réessayer.");
  });

  test("Google : le bouton dit qu’il s’ouvre ; au retour, la dernière étape crée le compte", async ({ page }) => {
    await acceptCookies(page);
    let compte: object = { user: null, mode: "supabase", fournisseurs: ["google"] };
    await page.route("**/api/account", (r) => r.fulfill({ json: compte }));
    // réponse vide (204) : le navigateur garde la page, comme pendant l'attente de Google
    await page.route("**/api/account/oauth/**", (r) => r.fulfill({ status: 204 }));
    await page.goto("/compte");
    await page.getByRole("radio", { name: "Créer un compte" }).click();
    await page.getByRole("button", { name: "Créer mon compte avec Google" }).click();
    const ouverture = page.getByRole("button", { name: "Ouverture de Google…" });
    await expect(ouverture).toHaveAttribute("aria-busy", "true");
    expect(await ouverture.evaluate((b) => getComputedStyle(b).opacity)).toBe("1");
    // page retrouvée par « Précédent » : le bouton reprend son nom
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    await expect(page.getByRole("button", { name: "Créer mon compte avec Google" })).toBeVisible();

    // retour de Google, premier passage : la dernière étape, à l'écran avec son bouton, au centre
    const user = { id: "google-1", email: "cliente@exemple.fr" };
    compte = { user, mode: "supabase", needsTerms: true, profile: { termsAcceptedAt: null } };
    await page.goto("/compte");
    await expect(page.getByRole("heading", { name: "Créer votre compte" })).toBeVisible();
    const creer = page.getByRole("button", { name: "Créer mon compte" });
    await expect(creer).toBeInViewport({ ratio: 1 });
    const cadre = (await page.locator("form.account-login").boundingBox())!;
    expect(Math.abs(cadre.x + cadre.width / 2 - (await page.evaluate(() => document.documentElement.clientWidth / 2)))).toBeLessThan(2);
    const envois: unknown[] = [];
    await page.route("**/api/account/profile", (r) => {
      envois.push(r.request().postDataJSON());
      const profile = { firstName: "Alma", lastName: "Martin", sizes: {}, termsAcceptedAt: "2026-12-23T08:00:00Z" };
      compte = { user, mode: "supabase", needsTerms: false, profile, orders: [], addresses: [], certificates: [] };
      return r.fulfill({ json: { ok: true, profile } });
    });
    await creer.click();
    await expect(page.getByText("Cochez cette case pour accepter les conditions générales d’utilisation.")).toBeVisible();
    expect(envois).toEqual([]);
    await page.locator('input[name="terms"]').check();
    await page.locator('input[name="marketing"]').check();
    await creer.click();
    // le compte est dit créé, même si Google l'avait ouvert plus tôt
    await expect(page.getByRole("heading", { level: 2, name: "Votre compte est créé" })).toBeFocused();
    await expect(page.getByText("Bienvenue, Alma.")).toBeVisible();
    expect(envois).toEqual([{ acceptTerms: true, marketingEmail: true }]);
  });

  test("nouvelles conditions : un compte existant les accepte, sans être dit créé", async ({ page }) => {
    await acceptCookies(page);
    const user = { id: "ancienne-1", email: "cliente@exemple.fr" };
    let compte: object = { user, mode: "supabase", needsTerms: true, profile: { termsAcceptedAt: "2026-10-01T08:00:00Z" } };
    await page.route("**/api/account", (r) => r.fulfill({ json: compte }));
    await page.goto("/compte");
    await expect(page.getByRole("heading", { name: "Avant de continuer" })).toBeVisible();
    await expect(page.locator('input[name="marketing"]')).toHaveCount(0);
    const accepter = page.waitForRequest((r) => r.url().endsWith("/api/account/profile") && r.method() === "PATCH");
    await page.route("**/api/account/profile", (r) => {
      compte = { user, mode: "supabase", needsTerms: false, profile: { firstName: "Iris", sizes: {}, termsAcceptedAt: "2026-12-23T08:00:00Z" }, orders: [], addresses: [], certificates: [] };
      return r.fulfill({ json: { ok: true } });
    });
    await page.locator('input[name="terms"]').check();
    await page.getByRole("button", { name: "Accepter et continuer" }).click();
    expect((await accepter).postDataJSON()).toEqual({ acceptTerms: true });
    await expect(page.getByRole("heading", { level: 2, name: "Bonjour, Iris" })).toBeVisible();
  });

  test("création refusée sans acceptation des CGU ; connexion refusée pour une adresse inconnue", async ({ request }) => {
    const r1 = await request.post("/api/account/login", { data: { email: "sans.cgu@exemple.fr", mode: "signup", terms: false }, headers: ipUnique() });
    expect(r1.status()).toBe(400);
    const r2 = await request.post("/api/account/login", { data: { email: `inconnue.${Date.now()}@exemple.fr`, mode: "login" }, headers: ipUnique() });
    expect(r2.status()).toBe(404);
    const r3 = await request.get("/api/account/export");
    expect(r3.status()).toBe(401);
    // les listes d'attente n'existent plus
    expect((await request.post("/api/waitlist", { data: { email: "a@exemple.fr", handle: "body-aura" } })).status()).toBe(404);
    expect((await request.delete("/api/account/waitlist?id=x")).status()).toBe(404);
  });
});
