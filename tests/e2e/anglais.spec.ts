import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { acceptCookies, ipUnique, outbox, waitForHydration } from "./helpers";
import { adminLogin } from "./admin-auth";

const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

/**
 * Version anglaise du site, sous /en (lib/i18n/routing.ts, proxy.ts) : mêmes pages, préfixées ;
 * <html lang="en"> ; aucun sélecteur de langue (brief du 09/11) : le site suit toujours la langue de
 * l'appareil, quelle que soit l'adresse tapée ; liens internes qui restent sous /en ; versions de
 * chaque page déclarées aux moteurs (hreflang), jamais redirigés.
 */

/** Liens internes de la page (hors API, fichiers et ancres). */
async function internalLinks(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLAnchorElement>("a[href^='/']")]
      .map((a) => a.getAttribute("href")!)
      .filter((h) => !/^\/(api|_next|media|brand)\//.test(h) && !/\.[a-z0-9]{2,5}(\?|#|$)/i.test(h)),
  );
}

test.describe("Version anglaise (/en)", () => {
  // un téléphone ou un ordinateur réglé en anglais
  test.use({ locale: "en-GB" });

  test("/en répond, en anglais : <html lang=\"en\">, l'Atelier et l'API restent hors de /en", async ({ page, request }) => {
    await acceptCookies(page);
    const res = await page.goto("/en");
    expect(res?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toHaveCount(1);
    for (const path of ["/en/gestion", "/en/api/products", "/en/prive-e2e0atelier0test"]) {
      expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
    }
  });

  test("bandeau cookies en anglais : les mêmes trois choix, dans la langue de la page (07/12)", async ({ page }) => {
    await page.goto("/en/boutique");
    await waitForHydration(page);
    const bandeau = page.getByRole("dialog", { name: "Cookies" });
    await expect(bandeau).toBeVisible();
    await expect(bandeau).toContainText("Essential cookies keep the site working.");
    await expect(bandeau.getByRole("link", { name: "Cookie policy" })).toHaveAttribute("href", "/en/cookies");
    await bandeau.getByRole("button", { name: "Customise" }).click();
    await expect(bandeau.getByRole("switch", { name: "Essential" })).toBeChecked();
    await expect(bandeau.getByText(/Tout accepter|Tout refuser|Personnaliser|Nécessaires/)).toHaveCount(0);
    await bandeau.getByRole("button", { name: "Refuse all" }).click();
    await expect(bandeau).toBeHidden();
  });

  test("panier et paiement sous /en : chaque refus dans la langue de la page (08/12)", async ({ page }) => {
    // la cliente mystère lisait « Ce code n’est pas valable. » et le refus de carte en français
    await acceptCookies(page);
    await page.goto("/en/boutique/body-aura");
    await waitForHydration(page);
    await page.locator(".product-form .chip").first().click();
    await page.locator(".product-form__actions").getByRole("button", { name: "Add to bag" }).click();
    const drawer = page.locator("dialog.drawer");
    await expect(drawer).toBeVisible();
    await drawer.getByText("Offer code or gift card").click();
    await drawer.getByLabel("Offer code").fill("WELCOME");
    await drawer.getByRole("button", { name: "Apply" }).first().click();
    await expect(drawer.getByRole("alert")).toHaveText("This code is not valid.");
    // une onzième pièce identique : la phrase de la Maison, en anglais
    const cart = (await (await page.request.get("/api/cart")).json()).cart as { lines: { id: string }[] };
    const onzieme = await page.request.post("/api/cart?langue=en", { data: { type: "update", lineId: cart.lines[0].id, quantity: 11 } });
    expect((await onzieme.json()).error).toMatch(/^For more than 10 identical pieces, write to the Maison/);
    // paiement : formulaire incomplet, carte de test refusée
    const commande = { email: "en.refus@exemple.fr", firstName: "Ann", lastName: "Test", address1: "12 rue de la Paix", zip: "75002", city: "Paris", country: "FR", shippingRateId: "fr-colissimo", paymentMethod: "card", acceptTerms: true, langue: "en" };
    const incomplet = await page.request.post("/api/checkout", { data: { ...commande, firstName: "" } });
    expect((await incomplet.json()).error).toBe("Please complete all required fields and accept the general terms of sale.");
    const refusee = await page.request.post("/api/checkout", { data: { ...commande, testOutcome: "declined" } });
    expect(refusee.status()).toBe(402);
    expect((await refusee.json()).error).toMatch(/^Payment declined by the bank/);
    // la version française garde ses phrases
    const fr = await page.request.post("/api/checkout", { data: { ...commande, langue: "fr", testOutcome: "declined" } });
    expect((await fr.json()).error).toMatch(/^Paiement refusé par la banque/);
    await page.request.post("/api/cart", { data: { type: "clear" } });
  });

  test("commande passée sous /en : noms des pièces, livraison, étape et e-mail en anglais (08/12)", async ({ page }) => {
    // la cliente mystère lisait « Le top Kira », « Colissimo suivi en France » et un e-mail en français
    const email = `en.commande.${Date.now()}@exemple.fr`;
    await acceptCookies(page);
    await page.goto("/en/boutique/top-kira");
    await waitForHydration(page);
    await page.locator(".product-form .chip").first().click();
    await page.locator(".product-form__actions").getByRole("button", { name: "Add to bag" }).click();
    const drawer = page.locator("dialog.drawer");
    await expect(drawer.getByText("The Kira top", { exact: true })).toBeVisible();
    await expect(drawer.getByText("Le top Kira")).toHaveCount(0);
    // modes de livraison et délais dans la langue de la page
    await page.goto("/en/commande");
    await waitForHydration(page);
    await expect(page.getByText("Tracked Colissimo in France")).toBeVisible();
    await expect(page.getByText("2 to 3 working days after dispatch")).toBeVisible();
    await expect(page.getByText(/Colissimo suivi|jours ouvrés/)).toHaveCount(0);
    // commande enregistrée en français pour l'Atelier, montrée et écrite en anglais à la cliente
    // une adresse à part : la limite de commandes par adresse reste aux autres parcours
    const res = await page.request.post("/api/checkout", {
      headers: ipUnique(),
      data: { email, firstName: "Ann", lastName: "Test", address1: "12 rue de la Paix", zip: "75002", city: "Paris", country: "FR", shippingRateId: "fr-colissimo", paymentMethod: "card", testOutcome: "accepted", acceptTerms: true, langue: "en" },
    });
    expect(res.ok(), await res.text()).toBeTruthy();
    const { number, token } = (await res.json()) as { number: string; token: string };
    await page.goto(`/en/commande/confirmation?n=${encodeURIComponent(number)}&t=${encodeURIComponent(token)}`);
    const recap = page.locator(".confirmation__details");
    await expect(recap.getByText("Order received", { exact: true })).toBeVisible();
    await expect(recap.getByText("The Kira top", { exact: true })).toBeVisible();
    await expect(recap.getByText("Delivery · Tracked Colissimo in France")).toBeVisible();
    await expect(recap.getByText(/Le top Kira|Commande reçue|Colissimo suivi/)).toHaveCount(0);
    // suivi : la même commande, en anglais
    await page.locator(".confirmation__actions").getByRole("link", { name: "Track my order" }).click();
    await expect(page).toHaveURL(/\/en\/suivi\//);
    await expect(page.getByText("The Kira top", { exact: true })).toBeVisible();
    await expect(page.getByText(/Le top Kira|Colissimo suivi/)).toHaveCount(0);
    // e-mail « Order received » : objet, pièce, livraison et lien de suivi en anglais
    await expect.poll(() => outbox().filter((m) => m.to === email).map((m) => m.subject)).toContain(`Your order ${number} has been received`);
    const mail = outbox().find((m) => m.to === email && m.subject.startsWith("Your order"))!;
    expect(mail.text).toContain("The Kira top");
    expect(mail.text).toContain("Tracked Colissimo in France");
    expect(mail.text).toMatch(/\/en\/suivi\//);
    expect(mail.text).not.toMatch(/Le top Kira|Colissimo suivi|Bonjour/);
  });

  test("aucun sélecteur de langue, ni dans l'en-tête ni dans le menu du téléphone", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique");
    await waitForHydration(page);
    await expect(page.locator(".site-header").getByRole("group", { name: /langue|language/i })).toHaveCount(0);
    await expect(page.locator(".site-header").getByRole("link", { name: "English" })).toHaveCount(0);
    await page.setViewportSize({ width: 360, height: 740 });
    await page.getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("link", { name: /^(English|Français)$/ })).toHaveCount(0);
  });

  test("les liens internes restent sous /en, aussi après une navigation dans le site", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/en/boutique");
    await waitForHydration(page);
    const links = await internalLinks(page);
    expect(links.length).toBeGreaterThan(10);
    expect(links.filter((h) => h !== "/en" && !h.startsWith("/en/") && !h.startsWith("/en?"))).toEqual([]);

    // une fiche, ouverte depuis la liste : la langue suit, sans recharger la page
    await page.locator("main a[href='/en/boutique/body-aura']").first().click();
    await expect(page).toHaveURL(/\/en\/boutique\/body-aura$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect((await internalLinks(page)).filter((h) => h !== "/en" && !h.startsWith("/en/") && !h.startsWith("/en?"))).toEqual([]);
  });

  test("« Find my size » : le calculateur d'abord, puis le tableau et ses intitulés en anglais", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/en/boutique/robe-odessa");
    await waitForHydration(page);
    await page.locator(".product-form__sizes").getByRole("button", { name: "Find my size" }).click();
    const guide = page.getByRole("dialog", { name: "Find my size" });
    await expect(guide).toBeVisible();
    await expect(guide.getByRole("columnheader")).toHaveText(["Size", "FR", "Bust", "Waist", "Hips"]);
    await expect(guide.getByText("Body measurements, in centimetres.")).toBeVisible();
    await expect(guide.getByText(/Tour de|Mesures du corps|Trouver ma taille/)).toHaveCount(0);
    // le calculateur précède le tableau
    const ordre = await guide.evaluate((d) => {
      const finder = d.querySelector(".size-finder")!;
      const table = d.querySelector("table")!;
      return Boolean(finder.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(ordre).toBe(true);
  });

  test("hreflang : chaque version déclare l'autre, canonique dans sa langue (vue d'un robot, jamais redirigé)", async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: GOOGLEBOT });
    const page = await ctx.newPage();
    for (const [path, canonical] of [
      ["/boutique", "/boutique"],
      ["/en/boutique", "/en/boutique"],
      ["/en", "/en"],
    ] as const) {
      await page.goto(path);
      const href = (sel: string) => page.locator(sel).getAttribute("href");
      expect(new URL((await href("link[rel='canonical']"))!).pathname, path).toBe(canonical);
      expect(new URL((await href("link[rel='alternate'][hreflang='fr-FR']"))!).pathname, path).toBe(canonical.replace(/^\/en(?=\/|$)/, "") || "/");
      expect(new URL((await href("link[rel='alternate'][hreflang='en']"))!).pathname, path).toBe(canonical.startsWith("/en") ? canonical : `/en${canonical}`);
      await expect(page.locator("link[rel='alternate'][hreflang='x-default']")).toHaveCount(1);
    }
    await ctx.close();
  });

  for (const path of ["/en", "/en/boutique/body-aura", "/en/cgu"]) {
    test(`accessibilité WCAG 2.1 AA (axe) : ${path}`, async ({ page }) => {
      await acceptCookies(page);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path, { waitUntil: "load" });
      await page.waitForTimeout(600);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const summary = results.violations.map((v) => `${v.id} (${v.impact}) : ${v.help} : ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(summary, summary.join("\n")).toEqual([]);
    });
  }

});

test.describe("Langue de l'appareil, quelle que soit l'adresse tapée", () => {
  test.describe("téléphone ou ordinateur en anglais", () => {
    test.use({ locale: "en-GB" });

    test("une adresse française s'ouvre en anglais, avant tout affichage, à chaque fois", async ({ page, request }) => {
      // vue du serveur : la redirection précède tout affichage
      const res = await request.get("/la-maison", { headers: { accept: "text/html", "accept-language": "en-GB,en;q=0.9" }, maxRedirects: 0 });
      expect(res.status()).toBe(307);
      expect(res.headers()["location"]).toMatch(/\/en\/la-maison$/);
      // aucun cookie de langue : rien n'est retenu
      expect(res.headers()["set-cookie"] ?? "").not.toContain("awrea_langue");

      await acceptCookies(page);
      await page.goto("/la-maison");
      await expect(page).toHaveURL(/\/en\/la-maison$/);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await page.goto("/");
      expect(new URL(page.url()).pathname).toBe("/en");
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    });
  });

  test("téléphone en français : une adresse anglaise tapée s'ouvre en français", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/");
    expect(new URL(page.url()).pathname).toBe("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await page.goto("/en/boutique?taille=S");
    expect(new URL(page.url()).pathname).toBe("/boutique");
    expect(new URL(page.url()).search).toBe("?taille=S");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  });

  test("téléphone dans une langue que le site ne parle pas : l'anglais", async ({ browser }) => {
    const ctx = await browser.newContext({ locale: "de-DE" });
    const page = await ctx.newPage();
    await acceptCookies(page);
    await page.goto("/la-maison");
    await expect(page).toHaveURL(/\/en\/la-maison$/);
    await ctx.close();
  });

  test("le pays n'est pas lu : seule compte la langue de l'appareil", async ({ browser }) => {
    for (const [locale, pays, attendu] of [["en-GB", "FR", "/en/la-maison"], ["fr-FR", "GB", "/la-maison"]] as const) {
      const ctx = await browser.newContext({ locale, extraHTTPHeaders: { "x-vercel-ip-country": pays } });
      const page = await ctx.newPage();
      await acceptCookies(page);
      await page.goto("/la-maison");
      expect(new URL(page.url()).pathname, `${locale} depuis ${pays}`).toBe(attendu);
      await ctx.close();
    }
  });

  test("robots d'indexation : la page demandée, sans détour", async ({ request }) => {
    const sansLangue = await request.get("/la-maison", { headers: { accept: "text/html", "accept-language": "" }, maxRedirects: 0 });
    expect(sansLangue.status()).toBe(200);
    for (const path of ["/la-maison", "/en/la-maison"]) {
      const robot = await request.get(path, { headers: { accept: "text/html", "accept-language": path.startsWith("/en") ? "fr-FR" : "en-US", "user-agent": GOOGLEBOT }, maxRedirects: 0 });
      expect(robot.status(), path).toBe(200);
    }
  });

  test("la créatrice connectée voit les deux versions, quelle que soit la langue de son téléphone", async ({ page }) => {
    test.setTimeout(120_000);
    await adminLogin(page);
    await page.goto("/en/la-maison");
    expect(new URL(page.url()).pathname).toBe("/en/la-maison");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.goto("/la-maison");
    expect(new URL(page.url()).pathname).toBe("/la-maison");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  });
});
