import { expect, test } from "@playwright/test";
import faq from "../../content/site/fr/faq.json";
import { acceptCookies, waitForHydration } from "./helpers";

/**
 * Questions fréquentes (22/12, demande de la créatrice) : un lien dans « Service client » en bas du
 * site, un thème à la fois, les réponses en volets, un fondu léger d'un thème à l'autre. Menu affiné, une
 * photo par thème et neuf questions au lieu de vingt-quatre le même jour.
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

    // la photo suit le thème : une seule à l'écran, celle du thème choisi
    const photo = page.locator("main figure img").filter({ visible: true });
    await expect(photo).toHaveCount(1);
    await expect(photo).toHaveAttribute("alt", faq.groupes[2].image.alt);

    // au clavier : flèches, Début, Fin
    await onglets.nth(2).press("ArrowLeft");
    await expect(onglets.nth(1)).toBeFocused();
    await expect(onglets.nth(1)).toHaveAttribute("aria-selected", "true");
    await onglets.nth(1).press("End");
    await expect(onglets.last()).toHaveAttribute("aria-selected", "true");
    await onglets.last().press("Home");
    await expect(onglets.first()).toHaveAttribute("aria-selected", "true");

    // aucun trait, aucune information à compléter sous les yeux des clientes
    await expect(page.locator("main hr, main mark.todo")).toHaveCount(0);
    await expect(page.locator("main").getByRole("link", { name: faq.fin.cta.label })).toHaveAttribute("href", "/contact");
  });

  test("le menu : une seule ligne, plus petit que les questions, aligné sur elles, de 360 à 1920 px", async ({ page }) => {
    await acceptCookies(page);
    for (const width of [360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/faq");
      const m = await page.evaluate(() => {
        const onglets = [...document.querySelectorAll<HTMLElement>("main [role=tab]")];
        const taille = (e: Element) => parseFloat(getComputedStyle(e).fontSize);
        const question = document.querySelector("main summary")!;
        const [menu, photo, bouton] = [onglets[0], document.querySelector("main figure")!, document.querySelector("main .btn")!].map((e) => e.getBoundingClientRect());
        return {
          lignes: new Set(onglets.map((o) => Math.round(o.getBoundingClientRect().top))).size,
          plusPetit: taille(onglets[0]) < taille(question),
          ecart: Math.abs(menu.left - question.getBoundingClientRect().left),
          cote: photo.right < menu.left,
          pied: Math.abs(photo.bottom - bouton.bottom),
          deborde: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      expect(m, `${width} px`).toMatchObject({ lignes: 1, plusPetit: true, cote: width >= 1024, deborde: 0 });
      expect(m.ecart, `${width} px`).toBeLessThan(1.5);
      // grand écran : l'invitation à écrire est posée au pied de la photo
      if (width === 1440) expect(m.pied).toBeLessThan(1.5);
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
