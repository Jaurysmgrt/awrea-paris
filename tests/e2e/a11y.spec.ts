import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { acceptCookies } from "./helpers";

const PAGES = ["/", "/boutique", "/boutique/robe-odessa", "/boutique/top-evina", "/boutique/top-kira", "/collections/hypnotic-lace", "/outfits", "/la-maison", "/atelier", "/sur-commande", "/guide-des-tailles", "/journal/dentelle-drapes-et-dorure", "/contact", "/faq", "/commande", "/compte"];

test.describe("Accessibilité WCAG 2.1 AA (axe-core)", () => {
  for (const path of PAGES) {
    test(path, async ({ page }) => {
      await acceptCookies(page);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path, { waitUntil: "load" });
      await page.waitForTimeout(600);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const summary = results.violations.map((v) => `${v.id} (${v.impact}) : ${v.help} — ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(summary, summary.join("\n")).toEqual([]);
    });
  }

  test("bandeau cookies : choix obligatoire, refuser aussi simple qu’accepter, preuve enregistrée", async ({ page }) => {
    await page.goto("/");
    // tant qu'aucun choix n'est fait : une fenêtre, la page voilée, immobile et hors d'atteinte du clavier
    const banner = page.getByRole("dialog", { name: "Cookies" });
    await expect(banner).toBeVisible();
    await expect(page.locator(".consent-veil")).toBeVisible();
    await expect(page.locator("main")).toHaveAttribute("inert", "");
    await expect(page.locator("html")).toHaveClass(/consent-bloque/);
    const refuse = banner.getByRole("button", { name: "Tout refuser", exact: true });
    const accept = banner.getByRole("button", { name: "Tout accepter", exact: true });
    await expect(refuse).toBeVisible();
    await expect(accept).toBeVisible();
    // même poids visuel : même classe, même taille
    const [r, a] = await Promise.all([refuse.boundingBox(), accept.boundingBox()]);
    expect(Math.abs(r!.width - a!.width)).toBeLessThan(2);
    expect(Math.abs(r!.height - a!.height)).toBeLessThan(2);
    expect(await refuse.getAttribute("class")).toBe(await accept.getAttribute("class"));
    const proof = page.waitForRequest((req) => req.url().endsWith("/api/consent") && req.method() === "POST");
    await refuse.click();
    await expect(banner).toBeHidden();
    await expect(page.locator(".consent-veil")).toHaveCount(0);
    await expect(page.locator("main")).not.toHaveAttribute("inert", "");
    expect((await proof).postDataJSON()).toMatchObject({ analytics: false, personalization: false, advertising: false, source: "banner" });
    const consent = (await page.context().cookies()).find((c) => c.name === "awrea_consent");
    expect(consent!.value).toMatch(/^2\.[A-Za-z0-9_-]+\.000\.\d+\./);
    // 13 mois au plus
    expect(consent!.expires * 1000 - Date.now()).toBeLessThanOrEqual(396 * 24 * 3600 * 1000);
  });

  test("bandeau cookies : là dès l’arrivée, et un choix fait avant que la page soit prête compte (23/12)", async ({ page }) => {
    // les scripts de la page arrivent en retard, comme sur un téléphone au réseau lent
    let ouvrir = () => {};
    let retenus = 0;
    const feuVert = new Promise<void>((r) => (ouvrir = r));
    // une expression exacte : avec baseURL, le motif « **/chunks/**/*.js » ne retient rien
    await page.route(/\/_next\/static\/chunks\/[^?]*\.js/, async (route) => {
      retenus += 1;
      await feuVert;
      await route.continue();
    });
    await page.goto("/", { waitUntil: "commit" });
    const banner = page.locator(".consent");
    await expect(banner).toBeVisible();
    expect(await banner.evaluate((e) => [getComputedStyle(e).opacity, e.getAnimations().length])).toEqual(["1", 0]);
    expect(await page.evaluate(() => document.documentElement.dataset.hydrated)).toBeUndefined();
    expect(retenus, "les scripts sont bien retenus").toBeGreaterThan(0);
    await banner.getByRole("button", { name: "Tout refuser", exact: true }).click();
    await expect(banner).toBeHidden();
    ouvrir();
    await expect.poll(async () => (await page.context().cookies()).find((c) => c.name === "awrea_consent")?.value ?? "").toMatch(/^2\.[A-Za-z0-9_-]+\.000\./);
    await expect(banner).toHaveCount(0);
    await expect(page.locator("main")).not.toHaveAttribute("inert", "");
  });

  test("cookies : la politique cookies se lit avant de choisir, sans voile", async ({ page }) => {
    await page.goto("/cookies");
    await expect(page.getByRole("region", { name: "Cookies" })).toBeVisible();
    await expect(page.locator(".consent-veil")).toHaveCount(0);
    await expect(page.locator("main")).not.toHaveAttribute("inert", "");
  });

  test("cookies : choix par catégorie et « Gérer mes cookies »", async ({ page }) => {
    await page.goto("/la-maison");
    const banner = page.getByRole("dialog", { name: "Cookies" });
    await banner.getByRole("button", { name: "Personnaliser" }).click();
    // seules les catégories qui déposent réellement quelque chose : aucun outil publicitaire n'est
    // branché ici, la catégorie « Publicité » ne se propose donc pas
    await expect(banner.getByRole("switch")).toHaveCount(3);
    await expect(banner.getByRole("switch", { name: "Publicité" })).toHaveCount(0);
    await expect(banner.getByRole("switch", { name: "Nécessaires" })).toBeDisabled();
    // le bandeau ne parle pas de publicité tant qu'aucun outil n'est branché (23/12)
    await expect(banner).not.toContainText(/publicit/i);
    await banner.getByRole("switch", { name: "Mesure d’audience" }).check();
    await banner.getByRole("button", { name: "Enregistrer mes choix" }).click();
    await expect(banner).toBeHidden();
    let consent = (await page.context().cookies()).find((c) => c.name === "awrea_consent");
    expect(consent!.value).toMatch(/\.100\./);
    // rouvrir depuis le pied de page (colonne LÉGAL, « Gérer mes cookies ») : un choix existe, pas de voile
    await page.locator("footer").getByRole("button", { name: "Gérer mes cookies" }).click();
    const reglages = page.getByRole("region", { name: "Cookies" });
    await expect(reglages).toBeVisible();
    await expect(page.locator(".consent-veil")).toHaveCount(0);
    await expect(reglages.getByRole("switch", { name: "Mesure d’audience" })).toBeChecked();
    await reglages.getByRole("switch", { name: "Personnalisation" }).check();
    await reglages.getByRole("button", { name: "Enregistrer mes choix" }).click();
    consent = (await page.context().cookies()).find((c) => c.name === "awrea_consent");
    expect(consent!.value).toMatch(/\.110\./);
  });

  test("navigation clavier : lien d’évitement et menu", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/la-maison");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Aller au contenu" })).toBeFocused();
    await page.keyboard.press("Tab");
    // ordinateur et tablette : la navigation est visible dès 768 px, sans bouton « Menu » ; le second
    // arrêt est le logo, lien vers l'accueil
    const phone = page.viewportSize()!.width < 768;
    if (!phone) {
      await expect(page.getByRole("link", { name: "Awrea Paris, page d’accueil" })).toBeFocused();
      return;
    }
    await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#site-menu")).toHaveAttribute("data-open", "true");
    await expect(page.locator("#site-menu a").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("#site-menu")).toHaveAttribute("data-open", "false");
  });
});
