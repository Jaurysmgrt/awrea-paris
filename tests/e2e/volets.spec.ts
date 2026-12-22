/**
 * Volets et sous-menus qui se déplient en douceur (22/12, « le texte arrive d'un coup, ça fait
 * brusque ») : la hauteur glisse, le contenu se pose en fondu, dans tous les navigateurs
 * (lib/deploi.ts, sans interpolate-size, absent de Safari et de Firefox).
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { acceptCookies, waitForHydration } from "./helpers";

/** Hauteur du bloc et opacité de son contenu, image par image, après un clic. */
async function suivre(page: Page, bouton: Locator, bloc: Locator, contenu: Locator) {
  await bloc.evaluate((el) => el.setAttribute("data-suivi", ""));
  await contenu.evaluate((el) => el.setAttribute("data-suivi-contenu", ""));
  await page.evaluate(() => {
    const w = window as unknown as { __suivi: { h: number; o: number }[] };
    const [b, c] = [document.querySelector("[data-suivi]")!, document.querySelector("[data-suivi-contenu]")!];
    w.__suivi = [];
    const releve = () => {
      w.__suivi.push({ h: Math.round(b.getBoundingClientRect().height), o: Number(getComputedStyle(c).opacity) });
      if (w.__suivi.length < 200) requestAnimationFrame(releve);
    };
    requestAnimationFrame(releve);
  });
  await bouton.click();
  await page.waitForTimeout(1300);
  const etats = await page.evaluate(() => (window as unknown as { __suivi: { h: number; o: number }[] }).__suivi);
  await page.evaluate(() => document.querySelectorAll("[data-suivi], [data-suivi-contenu]").forEach((e) => (e.removeAttribute("data-suivi"), e.removeAttribute("data-suivi-contenu"))));
  const [depart, arrivee] = [etats[0].h, etats.at(-1)!.h];
  const entre = etats.filter((e) => e.h > Math.min(depart, arrivee) + 2 && e.h < Math.max(depart, arrivee) - 2);
  return { depart, arrivee, etapes: new Set(entre.map((e) => e.h)).size, fondu: etats.some((e) => e.o > 0.05 && e.o < 0.95), fin: etats.at(-1)!.o };
}

test.describe("Volets en douceur", () => {
  test("fiche : « Description » s’ouvre et se referme en glissant, le texte en fondu", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique/top-evina");
    await waitForHydration(page);
    const volet = page.locator(".product__details details").first();
    const [titre, texte] = [volet.locator("summary"), volet.locator(".disclosure__body")];
    await titre.scrollIntoViewIfNeeded();
    const ouverture = await suivre(page, titre, volet, texte);
    expect(ouverture.arrivee).toBeGreaterThan(ouverture.depart + 40);
    expect(ouverture.etapes).toBeGreaterThan(5);
    expect(ouverture.fondu).toBe(true);
    expect(ouverture.fin).toBe(1);
    await expect(volet).toHaveAttribute("open", "");
    await expect(texte).toBeVisible();
    const fermeture = await suivre(page, titre, volet, texte);
    expect(fermeture.arrivee).toBe(ouverture.depart);
    expect(fermeture.etapes).toBeGreaterThan(5);
    await expect(volet).not.toHaveAttribute("open", "");
    await expect(volet).not.toHaveAttribute("data-ferme", "");
    // au clavier, et deux gestes coup sur coup : le volet reprend là où il en est
    await titre.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);
    await page.keyboard.press("Enter");
    await expect(volet).not.toHaveAttribute("open", "");
    await page.keyboard.press("Enter");
    await expect(texte).toBeVisible();
    await expect(volet).not.toHaveAttribute("data-glisse", "");
  });

  test("animations apaisées : le volet s’ouvre aussitôt", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await acceptCookies(page);
    await page.goto("/boutique/top-evina");
    await waitForHydration(page);
    const volet = page.locator(".product__details details").first();
    await volet.locator("summary").click();
    await expect(volet).toHaveAttribute("open", "");
    await expect(volet).not.toHaveAttribute("data-glisse", "");
  });

  test("téléphone : les sous-menus et les filtres se déplient de même", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await acceptCookies(page);
    await page.goto("/collections/hypnotic-lace");
    await waitForHydration(page);
    const filtrer = page.locator("main").getByRole("button", { name: "Filtrer", exact: true });
    const panneau = page.locator("main form", { hasText: "Filtrer par" });
    const filtres = await suivre(page, filtrer, panneau, panneau);
    expect(filtres.etapes).toBeGreaterThan(5);
    expect(filtres.fin).toBe(1);
    await page.getByRole("button", { name: "Voir les pièces" }).click();
    await expect(panneau).toBeHidden();
    await expect(filtrer).toBeFocused();
    await page.getByRole("button", { name: /^Menu/ }).first().click();
    const menu = page.locator("#site-menu");
    const listes = menu.locator(".site-menu__sub");
    await page.waitForTimeout(900);
    const sous = await suivre(page, menu.getByRole("button", { name: "La marque" }), listes.nth(0), listes.nth(0));
    expect(sous.etapes).toBeGreaterThan(5);
    await expect(menu.getByRole("link", { name: "À propos" })).toBeVisible();
    // ouvrir l'autre entrée referme la première
    await menu.getByRole("button", { name: "Collections" }).click();
    await expect(listes.nth(0)).toBeHidden();
    await expect(listes.nth(1)).toBeVisible();
    await expect(menu.getByRole("button", { name: "La marque" })).toHaveAttribute("aria-expanded", "false");
  });
});
