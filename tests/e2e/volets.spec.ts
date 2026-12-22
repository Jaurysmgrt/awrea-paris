/**
 * Volets et sous-menus qui se déplient en douceur (22/12, « le texte arrive d'un coup, ça fait
 * brusque ») : la hauteur glisse, le contenu se pose en fondu, rien ne saute à la fin, dans tous les
 * navigateurs (lib/deploi.ts, sans interpolate-size, absent de Safari et de Firefox).
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { acceptCookies, waitForHydration } from "./helpers";

type Image = { h: number; o: number; glisse: boolean };

/** Hauteur du bloc et opacité de son contenu, image par image, après un clic. */
async function suivre(page: Page, bouton: Locator, bloc: string, contenu = bloc) {
  await page.evaluate(
    ([b, c]) => {
      const w = window as unknown as { __suivi: Image[]; __tour: number };
      const tour = (w.__tour = (w.__tour ?? 0) + 1);
      w.__suivi = [];
      const releve = () => {
        if (w.__tour !== tour) return;
        const [bloc, contenu] = [document.querySelector<HTMLElement>(b), document.querySelector(c)];
        w.__suivi.push({ h: bloc?.getBoundingClientRect().height ?? 0, o: contenu ? Number(getComputedStyle(contenu).opacity) : 0, glisse: Boolean(bloc && "glisse" in bloc.dataset) });
        requestAnimationFrame(releve);
      };
      requestAnimationFrame(releve);
    },
    [bloc, contenu],
  );
  await bouton.click();
  await page.waitForTimeout(1300);
  const images = await page.evaluate(() => (window as unknown as { __suivi: Image[] }).__suivi);
  const [depart, arrivee] = [images[0].h, images.at(-1)!.h];
  const derniere = images.map((i) => i.glisse).lastIndexOf(true);
  return {
    depart,
    arrivee,
    /** hauteurs différentes vues en chemin */
    etapes: new Set(images.filter((i) => i.h > Math.min(depart, arrivee) + 2 && i.h < Math.max(depart, arrivee) - 2).map((i) => Math.round(i.h))).size,
    fondu: images.some((i) => i.o > 0.05 && i.o < 0.95),
    /** écart entre la dernière image du glissement et la suivante, puis la place finale */
    saut: Math.max(...images.slice(derniere + 1).map((i) => Math.abs(i.h - images[derniere].h))),
  };
}

/** Le bloc a glissé d'une hauteur à l'autre, sans saut à la fin. */
function enDouceur(s: Awaited<ReturnType<typeof suivre>>, sens: "ouvre" | "ferme") {
  expect(sens === "ouvre" ? s.arrivee - s.depart : s.depart - s.arrivee).toBeGreaterThan(24);
  expect(s.etapes).toBeGreaterThan(5);
  expect(s.saut).toBeLessThanOrEqual(2);
}

test.describe("Volets en douceur", () => {
  test("fiche : « Description » s’ouvre et se referme en glissant, le texte en fondu", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique/top-evina");
    await waitForHydration(page);
    const volet = page.locator(".product__details details").first();
    const [titre, texte] = [volet.locator("summary"), volet.locator(".disclosure__body")];
    await titre.scrollIntoViewIfNeeded();
    const ouverture = await suivre(page, titre, ".product__details details", ".product__details details .disclosure__body");
    enDouceur(ouverture, "ouvre");
    expect(ouverture.fondu).toBe(true);
    await expect(volet).toHaveAttribute("open", "");
    await expect(texte).toBeVisible();
    await expect(texte).toHaveCSS("opacity", "1");
    const fermeture = await suivre(page, titre, ".product__details details");
    enDouceur(fermeture, "ferme");
    expect(fermeture.arrivee).toBe(ouverture.depart);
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

  test("FAQ : une réponse s’ouvre sans que rien ne bouge à la fin", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/faq");
    await waitForHydration(page);
    const question = "[role=tabpanel][data-actif=true] details:nth-of-type(2)";
    const titre = page.locator(`${question} > summary`);
    enDouceur(await suivre(page, titre, question), "ouvre");
    enDouceur(await suivre(page, titre, question), "ferme");
  });

  test("accueil : « Lire la suite » déplie le texte, « Réduire » le replie", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/");
    await waitForHydration(page);
    await expect(page.locator("html")).toHaveAttribute("data-justification", "1");
    const bouton = page.locator(".repli__bouton");
    await bouton.scrollIntoViewIfNeeded();
    enDouceur(await suivre(page, bouton, ".repli", ".repli__suite"), "ouvre");
    await expect(bouton).toHaveAttribute("aria-expanded", "true");
    const repli = await suivre(page, bouton, ".repli", ".repli__suite");
    enDouceur(repli, "ferme");
    expect(repli.fondu).toBe(true);
    await expect(page.locator(".repli__suite")).toBeHidden();
    await expect(bouton).toHaveAttribute("aria-expanded", "false");
  });

  test("cookies : « Personnaliser » déplie les catégories", async ({ page }) => {
    await page.goto("/contact");
    await page.waitForTimeout(1500); // le bandeau arrive en fondu
    enDouceur(await suivre(page, page.getByRole("button", { name: "Personnaliser" }), ".consent__choices"), "ouvre");
    await expect(page.getByRole("button", { name: "Enregistrer mes choix" })).toBeVisible();
    await expect(page.getByRole("switch").nth(1)).toBeFocused();
  });

  test("animations apaisées : tout s’ouvre aussitôt", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await acceptCookies(page);
    await page.goto("/boutique/top-evina");
    await waitForHydration(page);
    const volet = page.locator(".product__details details").first();
    await volet.locator("summary").click();
    await expect(volet).toHaveAttribute("open", "");
    await expect(volet).not.toHaveAttribute("data-glisse", "");
    await page.goto("/");
    await waitForHydration(page);
    const bouton = page.locator(".repli__bouton");
    await bouton.click();
    await expect(page.locator(".repli__suite")).toBeVisible();
    await bouton.click();
    await expect(page.locator(".repli__suite")).toBeHidden();
  });

  test("téléphone : les sous-menus et les filtres se déplient de même", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await acceptCookies(page);
    await page.goto("/collections/hypnotic-lace");
    await waitForHydration(page);
    const filtrer = page.locator("main").getByRole("button", { name: "Filtrer", exact: true });
    const panneau = page.locator("main form", { hasText: "Filtrer par" });
    const filtres = await suivre(page, filtrer, "main form");
    enDouceur(filtres, "ouvre");
    expect(filtres.fondu).toBe(true);
    await page.getByRole("button", { name: "Voir les pièces" }).click();
    await expect(panneau).toBeHidden();
    await expect(filtrer).toBeFocused();
    await page.getByRole("button", { name: /^Menu/ }).first().click();
    const menu = page.locator("#site-menu");
    const listes = menu.locator(".site-menu__sub");
    await page.waitForTimeout(900);
    enDouceur(await suivre(page, menu.getByRole("button", { name: "La marque" }), "#site-menu .site-menu__sub"), "ouvre");
    await expect(menu.getByRole("link", { name: "À propos" })).toBeVisible();
    // ouvrir l'autre entrée referme la première
    enDouceur(await suivre(page, menu.getByRole("button", { name: "Collections" }), "#site-menu .site-menu__sub"), "ferme");
    await expect(listes.nth(0)).toBeHidden();
    await expect(listes.nth(1)).toBeVisible();
    await expect(menu.getByRole("button", { name: "La marque" })).toHaveAttribute("aria-expanded", "false");
  });
});
