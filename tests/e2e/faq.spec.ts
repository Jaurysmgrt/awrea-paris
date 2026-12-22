import { expect, test } from "@playwright/test";
import faq from "../../content/site/fr/faq.json";
import { acceptCookies, waitForHydration } from "./helpers";

/**
 * Questions fréquentes (22/12, demande de la créatrice) : un lien dans « Service client » en bas du
 * site, un thème à la fois, les réponses en volets, un fondu léger d'un thème à l'autre. Neuf questions,
 * puis le modèle qu'elle a envoyé : une ligne fine entre chaque question, le + et le − au bout, le menu
 * en haut, aucune photo.
 */
test.describe("Questions fréquentes", () => {
  test("depuis « Service client » en bas du site, un thème à la fois et les réponses en volets", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/contact");
    await waitForHydration(page);
    await page.locator("footer.site-footer").getByRole("link", { name: "FAQ", exact: true }).click();
    await expect(page).toHaveURL(/\/faq$/);
    await expect(page.getByRole("heading", { level: 1, name: faq.titre })).toBeVisible();

    // les thèmes, le premier ouvert ; ses questions seulement à l'écran, la première avec sa réponse
    const onglets = page.getByRole("tablist", { name: faq.themes }).getByRole("tab");
    await expect(onglets).toHaveText(faq.groupes.map((g) => g.titre));
    await expect(onglets.first()).toHaveAttribute("aria-selected", "true");
    const panneau = page.getByRole("tabpanel");
    await expect(panneau).toHaveCount(1);
    await expect(panneau.locator("summary")).toHaveText(faq.groupes[0].questions.map((q) => q.q));

    await expect(panneau.locator("details[open]")).toHaveCount(1);
    await expect(panneau.locator("details").first().locator("p")).toBeVisible();

    // une réponse se déroule, puis se referme quand on change de thème ; la page ne saute pas
    const hauteur = () => page.locator("main").evaluate((m) => (m as HTMLElement).offsetHeight);
    const avant = await hauteur();
    const derniere = panneau.locator("details").last();
    await derniere.locator("summary").click();
    await expect(derniere.locator("p")).toBeVisible();
    await onglets.nth(2).click();
    await expect(onglets.nth(2)).toHaveAttribute("aria-selected", "true");
    await expect(panneau.locator("summary")).toHaveText(faq.groupes[2].questions.map((q) => q.q));
    await expect(panneau.locator("details[open]")).toHaveCount(1);
    await expect(page.locator("main details[open]")).toHaveCount(faq.groupes.length);
    await expect.poll(hauteur).toBe(avant);

    // au clavier : flèches, Début, Fin
    await onglets.nth(2).press("ArrowLeft");
    await expect(onglets.nth(1)).toBeFocused();
    await expect(onglets.nth(1)).toHaveAttribute("aria-selected", "true");
    await onglets.nth(1).press("End");
    await expect(onglets.last()).toHaveAttribute("aria-selected", "true");
    await onglets.last().press("Home");
    await expect(onglets.first()).toHaveAttribute("aria-selected", "true");

    // aucune photo, aucune information à compléter sous les yeux des clientes
    await expect(page.locator("main img, main mark.todo")).toHaveCount(0);
    await expect(page.locator("main").getByRole("link", { name: faq.fin.cta.label })).toHaveAttribute("href", "/contact");
  });

  test("la liste : le menu posé sur la première ligne, une ligne fine sous chaque question, de 360 à 1920 px", async ({ page }) => {
    await acceptCookies(page);
    for (const width of [360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/faq");
      const m = await page.evaluate(() => {
        const cadre = (e: Element) => e.getBoundingClientRect();
        const menu = document.querySelector("main [role=tablist]")!;
        const onglets = [...menu.querySelectorAll("[role=tab]")];
        const questions = [...document.querySelectorAll("main [role=tabpanel][data-actif=true] details")];
        const trait = (e: Element) => parseFloat(getComputedStyle(e).borderBottomWidth);
        return {
          rangee: new Set(onglets.map((o) => Math.round(cadre(o).bottom))).size,
          colonnes: new Set(onglets.map((o) => Math.round(cadre(o).width))).size,
          coupes: onglets.filter((o) => o.scrollWidth > o.clientWidth + 1).length,
          traits: [menu, ...questions].map(trait),
          bords: [...questions, menu].every((q) => Math.abs(cadre(q).left - cadre(menu).left) < 1 && Math.abs(cadre(q).right - cadre(menu).right) < 1),
          colle: Math.abs(cadre(questions[0]).top - cadre(menu).bottom),
          choisi: parseFloat(getComputedStyle(onglets[0], "::after").height),
          deborde: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      expect(m, `${width} px`).toMatchObject({ rangee: 1, coupes: 0, traits: [1, 1, 1, 1], bords: true, choisi: 3, deborde: 0 });
      expect(m.colonnes, `${width} px`).toBeLessThanOrEqual(2); // un tiers de la largeur, à un pixel près
      expect(m.colle, `${width} px`).toBeLessThan(1);
    }
  });

  test("une adresse qui vise une question ouvre son thème et sa réponse", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/faq#livraison-frais");
    await waitForHydration(page);
    await expect(page.getByRole("tab", { name: "Livraison et retours" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#livraison-frais")).toHaveAttribute("open", "");
    await expect(page.locator("#livraison-frais p")).toBeInViewport();
    // chaque question a sa propre ancre (liens de la recherche)
    const ancres = await page.locator("main details").evaluateAll((d) => d.map((x) => x.id));
    expect(new Set(ancres).size).toBe(faq.groupes.flatMap((g) => g.questions).length);
  });
});
