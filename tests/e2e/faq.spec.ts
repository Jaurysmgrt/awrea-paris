import { expect, test } from "@playwright/test";
import faq from "../../content/site/fr/faq.json";
import { acceptCookies, waitForHydration } from "./helpers";

/**
 * Questions fréquentes (22/12, demande de la créatrice) : un lien dans « Service client » en bas du
 * site, un thème à la fois, les réponses en volets, un fondu léger d'un thème à l'autre.
 */
test.describe("Questions fréquentes", () => {
  test("depuis « Service client » en bas du site, un thème à la fois et les réponses en volets", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/contact");
    await waitForHydration(page);
    await page.locator("footer.site-footer").getByRole("link", { name: "FAQ", exact: true }).click();
    await expect(page).toHaveURL(/\/faq$/);
    await expect(page.getByRole("heading", { level: 1, name: faq.titre })).toBeVisible();

    // les cinq thèmes, le premier ouvert ; ses questions seulement à l'écran
    const onglets = page.getByRole("tablist", { name: faq.themes }).getByRole("tab");
    await expect(onglets).toHaveText(faq.groupes.map((g) => g.titre));
    await expect(onglets.first()).toHaveAttribute("aria-selected", "true");
    const panneau = page.getByRole("tabpanel");
    await expect(panneau).toHaveCount(1);
    await expect(panneau.locator("summary")).toHaveText(faq.groupes[0].questions.map((q) => q.q));

    // une réponse se déroule, puis se referme quand on change de thème ; la page ne saute pas
    const hauteur = () => page.locator("main").evaluate((m) => (m as HTMLElement).offsetHeight);
    const avant = await hauteur();
    const premiere = panneau.locator("details").first();
    await premiere.locator("summary").click();
    await expect(premiere.locator("p")).toBeVisible();
    await onglets.nth(2).click();
    await expect(onglets.nth(2)).toHaveAttribute("aria-selected", "true");
    await expect(panneau.locator("summary")).toHaveText(faq.groupes[2].questions.map((q) => q.q));
    await expect(page.locator("main details[open]")).toHaveCount(0);
    await expect.poll(hauteur).toBe(avant);

    // au clavier : flèches, Début, Fin
    await onglets.nth(2).press("ArrowDown");
    await expect(onglets.nth(3)).toBeFocused();
    await expect(onglets.nth(3)).toHaveAttribute("aria-selected", "true");
    await onglets.nth(3).press("Home");
    await expect(onglets.first()).toHaveAttribute("aria-selected", "true");

    // aucun trait, aucune information à compléter sous les yeux des clientes
    await expect(page.locator("main hr, main mark.todo")).toHaveCount(0);
    await expect(page.locator("main").getByRole("link", { name: faq.fin.cta.label })).toHaveAttribute("href", "/contact");
  });

  test("ordinateur : chaque thème sur une ligne, les questions alignées sur le texte du bas de page", async ({ page }) => {
    await acceptCookies(page);
    for (const width of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/faq");
      const m = await page.evaluate(() => {
        const onglets = [...document.querySelectorAll<HTMLElement>("main [role=tab]")];
        const gauche = (s: string) => document.querySelector(s)!.getBoundingClientRect().left;
        return { hauteurs: new Set(onglets.map((o) => Math.round(o.getBoundingClientRect().height))).size, ecart: Math.abs(gauche("main summary") - gauche("#faq-ecrire")) };
      });
      expect(m.hauteurs, `${width} px`).toBe(1);
      expect(m.ecart, `${width} px`).toBeLessThan(1.5);
    }
  });

  test("une adresse qui vise une question ouvre son thème et sa réponse", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/faq#livraison-frais");
    await waitForHydration(page);
    await expect(page.getByRole("tab", { name: "Livraison" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#livraison-frais")).toHaveAttribute("open", "");
    await expect(page.locator("#livraison-frais p")).toBeInViewport();
    // chaque question a sa propre ancre (liens de la recherche)
    const ancres = await page.locator("main details").evaluateAll((d) => d.map((x) => x.id));
    expect(new Set(ancres).size).toBe(faq.groupes.flatMap((g) => g.questions).length);
  });
});
