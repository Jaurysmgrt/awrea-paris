import { expect, test, type Locator, type Page } from "@playwright/test";
import { acceptCookies, waitForHydration } from "./helpers";

/**
 * « Quand on passe vite des fois ça clignote, même quand on passe lentement de temps à temps » (vidéo de
 * la Maison du 28/12, Safari sur Mac) : les six causes, mesurées image par image.
 */
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await acceptCookies(page);
});

const entree = (page: Page, nom: string) => page.locator(".site-nav__list").getByRole("button", { name: nom });
const milieu = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

/** relève une valeur calculée à chaque image pendant un geste, et rend toutes les valeurs vues */
async function pendant(page: Page, cible: Locator, propriete: "opacity" | "color", geste: () => Promise<void>) {
  await cible.evaluate((el, p) => {
    const w = window as unknown as { __vues: string[]; __suivre: boolean };
    w.__vues = [];
    w.__suivre = true;
    const lire = () => {
      if (!w.__suivre) return;
      w.__vues.push(getComputedStyle(el)[p as "opacity"]);
      requestAnimationFrame(lire);
    };
    lire();
  }, propriete);
  await geste();
  await page.waitForTimeout(400);
  return page.evaluate(() => {
    const w = window as unknown as { __vues: string[]; __suivre: boolean };
    w.__suivre = false;
    return [...new Set(w.__vues)];
  });
}

/** la souris va d'un point à l'autre pas à pas, sans se presser */
async function glisser(page: Page, a: { x: number; y: number }, b: { x: number; y: number }, pas = 60) {
  for (let i = 0; i <= pas; i++) {
    await page.mouse.move(a.x + ((b.x - a.x) * i) / pas, a.y + ((b.y - a.y) * i) / pas);
    await page.waitForTimeout(8);
  }
}

test("le voile du menu est une vraie boîte à la taille de l'écran, sans allonger une page courte", async ({ page }) => {
  await page.goto("/contact");
  await waitForHydration(page);
  await entree(page, "Collections").hover();
  await expect(page.locator(".site-header")).toHaveAttribute("data-ouvert", "true");
  // peint hors de sa boîte, il restait invisible pendant tout le fondu dans Safari, puis surgissait
  const voile = await page.locator(".site-header").evaluate((el) => {
    const s = getComputedStyle(el, "::after");
    return { hauteur: parseFloat(s.height), largeur: parseFloat(s.width), position: s.position, bordure: s.borderImageSource };
  });
  expect(voile.position).toBe("fixed");
  expect(voile.hauteur).toBe(900);
  expect(voile.largeur).toBeGreaterThan(1400);
  expect(voile.bordure).toBe("none");
});

test("d'une photo du menu à l'autre, les photos voisines ne se rallument jamais", async ({ page }) => {
  await page.goto("/contact");
  await waitForHydration(page);
  await entree(page, "Collections").hover();
  const cartes = page.locator(".site-nav__carte");
  await expect(cartes.first()).toBeVisible();
  const [a, b] = [await milieu(cartes.nth(1)), await milieu(cartes.nth(5))];
  await page.mouse.move(a.x, a.y, { steps: 4 });
  const premiere = cartes.nth(0).locator(".site-nav__photo");
  await expect.poll(() => premiere.evaluate((el) => getComputedStyle(el).opacity)).toBe("0.4");
  // la première photo n'est jamais survolée : elle garde la même valeur du début à la fin
  expect(await pendant(page, premiere, "opacity", () => glisser(page, a, b))).toEqual(["0.4"]);
  // entre deux photos, la souris est toujours sur l'une d'elles
  const [g, d] = [(await cartes.nth(2).boundingBox())!, (await cartes.nth(3).boundingBox())!];
  for (const x of [g.x + g.width + 1, (g.x + g.width + d.x) / 2, d.x - 1]) {
    expect(await page.evaluate(([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest(".site-nav__carte")), [x, g.y + 20])).toBe(true);
  }
});

test("menu ouvert, la recherche et le panier gardent la même teinte des liens aux photos ; les liens voisins aussi", async ({ page }) => {
  await page.goto("/contact");
  await waitForHydration(page);
  await entree(page, "Collections").hover();
  const carte = page.locator(".site-nav__carte").nth(1);
  await expect(carte).toBeVisible();
  const [a, b] = [await milieu(carte), await milieu(page.locator('.site-nav__panneau[data-open="true"] .site-nav__sub .link').first())];
  await page.mouse.move(a.x, a.y, { steps: 4 });
  await page.waitForTimeout(600);
  const recherche = page.locator(".site-header__search");
  expect(await pendant(page, recherche, "color", async () => { await glisser(page, a, b, 30); await glisser(page, b, a, 30); })).toHaveLength(1);

  await entree(page, "La marque").hover();
  const liens = page.locator('.site-nav__panneau[data-open="true"] .site-nav__sub .link');
  await expect(liens).toHaveCount(3);
  await page.waitForTimeout(500);
  const [c, d] = [await milieu(liens.nth(0)), await milieu(liens.nth(1))];
  await page.mouse.move(c.x, c.y, { steps: 6 });
  await page.waitForTimeout(600);
  expect(await pendant(page, liens.nth(2), "color", () => glisser(page, c, d))).toHaveLength(1);
});

test("au clic sur une pièce, le menu reste en place tant que l'écran n'est pas couvert, puis disparaît d'un coup", async ({ page }) => {
  await page.goto("/contact");
  await waitForHydration(page);
  await entree(page, "Collections").hover();
  const carte = page.locator(".site-nav__carte").nth(2);
  await expect(carte).toBeVisible();
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const w = window as unknown as { __etats: { couvert: number; feuille: number }[] };
    w.__etats = [];
    const lire = () => {
      w.__etats.push({
        couvert: Number(getComputedStyle(document.querySelector(".page-fade")!).opacity),
        feuille: Number(getComputedStyle(document.querySelector(".site-header__feuille")!).opacity),
      });
      requestAnimationFrame(lire);
    };
    lire();
  });
  await carte.click();
  await expect(page).toHaveURL(/\/boutique\//);
  await expect.poll(() => page.locator(".page-fade").evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
  const etats = await page.evaluate(() => (window as unknown as { __etats: { couvert: number; feuille: number }[] }).__etats);
  const plein = etats.findIndex((e) => e.couvert > 0.99);
  expect(plein).toBeGreaterThan(0);
  // avant : jamais la page quittée sans son menu ; après : jamais le menu sur la nouvelle page
  expect(Math.min(...etats.slice(0, plein).map((e) => e.feuille))).toBe(1);
  const decouverte = etats.findIndex((e, i) => i > plein && e.couvert < 0.97);
  expect(Math.max(...etats.slice(decouverte).map((e) => e.feuille))).toBe(0);
  await expect(page.locator(".site-header")).not.toHaveAttribute("data-ouvert", /.*/);
});

test("carte d'une pièce : la seconde photo n'arrive que prête, sans fond qui grise la première", async ({ page }) => {
  await page.goto("/boutique");
  await waitForHydration(page);
  const carte = page.locator(".product-card:has(.product-card__img--alt)").first();
  const seconde = carte.locator(".product-card__img--alt");
  await expect(seconde).toHaveAttribute("data-prete", "");
  expect(await seconde.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  // une souris qui ne fait que passer n'allume rien ; posée, la seconde photo vient
  const m = await milieu(carte.locator(".product-card__media"));
  await page.mouse.move(m.x, m.y);
  await page.mouse.move(m.x, 2);
  await page.waitForTimeout(200);
  expect(await seconde.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
  await page.mouse.move(m.x, m.y);
  await expect.poll(() => seconde.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  // pas encore prête : la première photo reste seule
  await seconde.evaluate((el) => delete (el as HTMLElement).dataset.prete);
  await expect.poll(() => seconde.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
});

test("en revenant en arrière, les photos déjà vues sont là tout de suite, sans fondu", async ({ page }) => {
  await page.goto("/boutique");
  await waitForHydration(page);
  await page.locator(".product-card__link").first().click();
  await expect(page).toHaveURL(/\/boutique\/.+/);
  await expect.poll(() => page.locator(".page-fade").evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
  await page.goBack();
  await expect(page).toHaveURL(/\/boutique$/);
  await expect(page.locator(".product-card").first()).toBeVisible();
  expect(await page.locator("main .media[data-apparition]").count()).toBe(0);
  expect(await page.locator(".product-card__img img").first().evaluate((el: HTMLImageElement) => getComputedStyle(el).opacity)).toBe("1");
});
