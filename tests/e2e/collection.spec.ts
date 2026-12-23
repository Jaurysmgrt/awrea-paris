/**
 * Collection, toutes les pièces et fiche d'une pièce, d'après la maquette PAGE PRODUIT : grand titre
 * centré, texte officiel de la collection (data-officiel), colonne « Filtrer par » (Catégorie, Prix,
 * Taille, Collection) dont les choix vivent dans l'adresse, cartes des pièces ; sur téléphone, le
 * panneau des filtres s'ouvre avec le bouton « Filtrer ». Fiche : nom dans la police des textes, prix, pastille
 * « Nouveau », « Réalisé à l'unité, rien que pour vous », bloc « Créée pour vous » (délai de confection, lien vers les étapes), guide des tailles.
 *
 * L'agent Catalogue peut publier une pièce d'essai pendant les tests (gestion.spec.ts) : les
 * vérifications portent sur les pièces de la collection, jamais sur un total exact.
 */
import { expect, test, type Page } from "@playwright/test";
import { CONSENT_COOKIE, CONSENT_POLICY_VERSION, encodeConsent } from "../../lib/consent";
import { acceptCookies, test_base, waitForHydration } from "./helpers";
import boutique from "../../content/site/fr/boutique.json";
import collectionsTexts from "../../content/site/fr/collections.json";
import catalogue from "../../content/site/fr/catalogue.json";
import fiche from "../../content/site/fr/fiche-piece.json";
import { collections } from "../../data/demo/collections";
import { products as demo } from "../../data/demo/products";

const f = boutique.filtres;
const plain = (s: string) => s.replace(/[\s ]+/g, " ").trim();
const ROBES = ["robe-odessa", "robe-aria", "robe-sienna"];
const MOINS_DE_100 = ["body-aura", "body-gaia", "top-evina", "top-kira"];
const card = (page: Page, handle: string) => page.locator(`main .product-card a[href="/boutique/${handle}"]`).first();
const filters = (page: Page) => page.getByRole("form", { name: f.titre });
const option = (page: Page, label: string) => filters(page).locator("label").filter({ hasText: new RegExp(`^${label}$`) });
const status = (page: Page) => page.locator("main").getByRole("status").filter({ hasText: /pièce/ });

async function open(page: Page, path: string) {
  await acceptCookies(page);
  await page.goto(path);
  await expect(page.locator("h1")).toHaveCount(1);
  await waitForHydration(page);
}

test.describe("Collection Hypnotic Lace (ordinateur)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("grand titre centré, texte officiel de la collection, filtres et sept cartes", async ({ page }) => {
    await open(page, "/collections/hypnotic-lace");
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toContainText("Collection");
    await expect(h1).toContainText("Hypnotic Lace");
    // le nom de la collection sans guillemets (demande du 09/12)
    expect(await h1.innerText()).not.toMatch(/[«»“”]/);
    await expect(h1).toHaveCSS("text-align", "center");

    // TEXTE DE COLLECTION, mot pour mot et dans l'ordre, marqué comme texte officiel
    const c = collections[0];
    const official = plain((await page.locator("main [data-officiel]").allTextContents()).join(" "));
    let last = -1;
    for (const p of [c.lead, ...c.intention]) {
      const at = official.indexOf(plain(p));
      expect(at, p.slice(0, 40)).toBeGreaterThan(last);
      last = at;
    }

    // « Filtrer par » : quatre groupes sans filet (14/12), Catégorie ouverte sur « Tout »
    await expect(filters(page).getByRole("heading", { name: f.titre })).toBeVisible();
    for (const g of Object.values(f.groupes)) await expect(filters(page).locator("summary", { hasText: g })).toBeVisible();
    await expect(filters(page).getByRole("radio", { name: f.tout.categorie, exact: true })).toBeChecked();
    for (const label of [boutique.categories.robe, boutique.categories.body, boutique.categories.top]) await expect(option(page, label)).toBeVisible();

    for (const handle of [...ROBES, ...MOINS_DE_100]) await expect(card(page, handle)).toBeVisible();
    // cartes épurées (refonte du 05/12) : photo, nom et prix ; plus aucune mention « visuels
    // provisoires » depuis le 19/12 (demande de la créatrice)
    await expect(page.locator("main .product-card .badge")).toHaveCount(0);
    await expect(page.locator("main").getByText(/visuels? provisoires?/i)).toHaveCount(0);
    await expect(status(page)).toContainText(/\d+ pièces/);
    await expect(page.getByRole("button", { name: f.bouton, exact: true })).toBeHidden();
  });

  test("les filtres vivent dans l'adresse : catégorie, taille, partage, effacement", async ({ page }) => {
    await open(page, "/collections/hypnotic-lace");
    await option(page, boutique.categories.robe).click();
    await expect(page).toHaveURL(/\/collections\/hypnotic-lace\?categorie=robe$/);
    await expect(filters(page).getByRole("radio", { name: boutique.categories.robe, exact: true })).toBeChecked();
    for (const handle of ROBES) await expect(card(page, handle)).toBeVisible();
    await expect(page.locator('main .product-card a[href^="/boutique/body-"], main .product-card a[href^="/boutique/top-"]')).toHaveCount(0);
    await expect(status(page)).toHaveText(/^\d+ pièces$/);

    // Taille : groupe fermé, ouvert d'un clic ; le choix s'ajoute à l'adresse
    await filters(page).locator("summary", { hasText: f.groupes.taille }).click();
    await option(page, "M").click();
    await expect(page).toHaveURL(/categorie=robe&taille=M$/);

    // l'adresse se partage : la page filtrée est rendue telle quelle par le serveur
    await page.goto("/collections/hypnotic-lace?categorie=robe&taille=M");
    await expect(filters(page).getByRole("radio", { name: boutique.categories.robe, exact: true })).toBeChecked();
    await expect(filters(page).getByRole("radio", { name: "M", exact: true })).toBeChecked();
    for (const handle of ROBES) await expect(card(page, handle)).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

    await waitForHydration(page);
    await page.getByRole("link", { name: f.effacer }).click();
    await expect(page).toHaveURL(/\/collections\/hypnotic-lace$/);
    for (const handle of MOINS_DE_100) await expect(card(page, handle)).toBeVisible();
  });

  test("prix, choix au clavier, aucun résultat, valeur inconnue ignorée", async ({ page }) => {
    await open(page, "/collections/hypnotic-lace?prix=moins-de-100");
    for (const handle of MOINS_DE_100) await expect(card(page, handle)).toBeVisible();
    for (const handle of ROBES) await expect(card(page, handle)).toHaveCount(0);

    // au clavier : les flèches parcourent les choix d'un groupe et l'appliquent
    const tout = filters(page).getByRole("radio", { name: f.tout.categorie, exact: true });
    await tout.focus();
    await page.keyboard.press("ArrowDown");
    await expect(filters(page).getByRole("radio", { name: boutique.categories.robe, exact: true })).toBeChecked();
    await expect(page).toHaveURL(/categorie=robe/);

    // robes à moins de 100 € : aucune ; un message et le lien pour tout revoir
    await expect(page.getByText(boutique.vide.texte)).toBeVisible();
    await expect(status(page)).toHaveText(f.resultats.aucune);
    await page.getByRole("link", { name: boutique.vide.lien }).click();
    await expect(page).toHaveURL(/\/collections\/hypnotic-lace$/);
    for (const handle of ROBES) await expect(card(page, handle)).toBeVisible();

    await page.goto("/collections/hypnotic-lace?categorie=inconnue&taille=XXXL&prix=gratuit");
    for (const handle of [...ROBES, ...MOINS_DE_100]) await expect(card(page, handle)).toBeVisible();
    await expect(filters(page).getByRole("radio", { name: f.tout.categorie, exact: true })).toBeChecked();
  });

  // demande du 15/12 : les pièces toujours du plus petit prix au plus grand, sans choix de tri
  test("les pièces sont rangées du plus petit prix au plus grand, filtrées ou non", async ({ page }) => {
    const prix = new Map(demo.map((p) => [p.handle, p.price]));
    const ordre = async () => {
      const hrefs = await page.locator("main .product-card__link").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""));
      return hrefs.map((h) => prix.get(h.replace("/boutique/", "")) ?? NaN);
    };
    const croissant = (xs: number[]) => xs.length > 1 && xs.every((x, i) => i === 0 || x >= xs[i - 1]);
    for (const path of ["/collections/hypnotic-lace", "/boutique", "/collections/hypnotic-lace?categorie=robe"]) {
      await open(page, path);
      expect(croissant(await ordre()), path).toBe(true);
    }
    // aucun choix de tri à faire
    await expect(filters(page).getByText(/^Trier/)).toHaveCount(0);
  });

  test("le filtre Collection mène à toutes les pièces, avec la même sélection", async ({ page }) => {
    await open(page, "/collections/hypnotic-lace?categorie=body");
    await filters(page).locator("summary", { hasText: f.groupes.collection }).click();
    await option(page, f.tout.collection).click();
    await expect(page).toHaveURL(/\/boutique\?categorie=body$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(boutique.titre);
    await expect(card(page, "body-aura")).toBeVisible();
    await expect(card(page, "robe-odessa")).toHaveCount(0);
  });

  test("toutes les pièces : même langage, filtre Collection", async ({ page }) => {
    await open(page, "/boutique");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(boutique.titre);
    await filters(page).locator("summary", { hasText: f.groupes.collection }).click();
    await option(page, "Hypnotic Lace").click();
    await expect(page).toHaveURL(/\/boutique\?collection=hypnotic-lace$/);
    for (const handle of [...ROBES, ...MOINS_DE_100]) await expect(card(page, handle)).toBeVisible();
  });

  test("la page des collections : titre, accroche officielle, lien vers la collection", async ({ page }) => {
    await open(page, "/collections");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(collectionsTexts.titre);
    await expect(page.locator("main [data-officiel]").first()).toContainText(plain(collections[0].lead));
    await page.getByRole("link", { name: plain(collectionsTexts.voir.replace("{collection}", "Hypnotic Lace")) }).click();
    await expect(page).toHaveURL(/\/collections\/hypnotic-lace$/);
  });
});

test.describe("Collection sur téléphone", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test("les filtres passent dans un panneau ouvert par « Filtrer », en tête de liste", async ({ page }) => {
    await open(page, "/collections/hypnotic-lace");
    const toggle = page.getByRole("button", { name: f.bouton, exact: true });
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(filters(page)).toBeHidden();
    await expect(card(page, "body-aura")).toBeVisible();

    await toggle.click();
    await expect(filters(page)).toBeVisible();
    await option(page, boutique.categories.body).click();
    await expect(page).toHaveURL(/categorie=body$/);
    const active = page.getByRole("button", { name: f.boutonActifs.replace("{n}", "1") });
    await expect(active).toHaveAttribute("aria-expanded", "true");

    await filters(page).getByRole("button", { name: f.fermer }).click();
    await expect(filters(page)).toBeHidden();
    await expect(active).toBeFocused();
    await expect(card(page, "body-aura")).toBeVisible();
    await expect(card(page, "robe-odessa")).toHaveCount(0);
  });

  // 20/12 : sur la photo de détail (la loupe), la dernière, le doigt ne ramenait plus aux précédentes
  test("galerie de la fiche : on glisse vers la photo de détail, puis on revient en arrière", async ({ page }) => {
    await open(page, "/boutique/robe-odessa");
    const track = page.locator(".gallery__track");
    const compteur = page.locator(".gallery__count");
    await track.scrollIntoViewIfNeeded();
    await expect(compteur).toHaveText("1 / 2");
    const cdp = await page.context().newCDPSession(page);
    const glisser = async (depart: number, dx: number) => {
      const box = (await track.boundingBox())!;
      const x = box.x + box.width * depart;
      const y = box.y + box.height / 2;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let k = 1; k <= 12; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * k) / 12, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    await glisser(0.6, -200);
    await expect(compteur).toHaveText("2 / 2");
    await glisser(0.4, 200);
    await expect(compteur).toHaveText("1 / 2");
  });
});

test.describe("Fiche d'une pièce", () => {
  // visite du 07/12 : la fiche se terminait sans rien pour continuer
  test("fin de la fiche : « Pour l’accompagner », d’autres pièces de la collection, jamais la pièce elle-même", async ({ page, isMobile }) => {
    await open(page, "/boutique/robe-odessa");
    const bloc = page.locator("section", { has: page.getByRole("heading", { level: 2, name: catalogue.completer.titre }) });
    const cartes = bloc.locator(".product-card a[href^='/boutique/']");
    // deux cartes côte à côte sur téléphone, trois dès la tablette
    await expect(cartes.filter({ visible: true })).toHaveCount(isMobile ? 2 : 3);
    const liens = await cartes.evaluateAll((els) => els.map((a) => a.getAttribute("href")));
    expect(liens).not.toContain("/boutique/robe-odessa");
    // les autres familles d'abord : sous une robe, un body
    expect(liens[0]).toMatch(/^\/boutique\/(body|top)-/);
  });

  // cahier de la créatrice du 23/11 : la pièce faite pour vous, expliquée sans quitter la fiche
  test("bloc « Créée pour vous » : sous le bouton, trois repères, le délai de confection, le lien vers les étapes", async ({ page }) => {
    await open(page, "/boutique/robe-aria");
    const main = page.locator("main");
    const bloc = main.locator("div", { has: page.getByRole("heading", { level: 2, name: fiche.pourVous.titre }) }).last();
    await expect(bloc.getByRole("heading", { level: 2, name: fiche.pourVous.titre })).toBeVisible();
    await expect(bloc.getByText(fiche.pourVous.texte)).toBeVisible();
    // trois repères, chacun avec sa petite icône (ciseaux, étiquette, coche), et l'horloge du délai :
    // quatre icônes décoratives au trait un peu plus appuyé (20/12, l'étiquette à la place du losange)
    const points = bloc.locator("li");
    await expect(points).toHaveText(fiche.pourVous.points.map((p) => p.texte));
    await expect(bloc.locator("svg[aria-hidden='true']")).toHaveCount(4);
    await expect(points.locator("svg")).toHaveCount(3);
    expect(await bloc.locator("svg").first().evaluate((el) => getComputedStyle(el).strokeWidth)).toBe("1.5px");
    await expect(bloc.locator("[data-delai]")).toContainText(/Délai de confection\s:\s3\s+à\s+4\s+semaines/);
    // près du bouton : juste dessous, avant les rubriques
    const [actions, tete, rubriques] = await Promise.all([main.locator(".product-form__actions").boundingBox(), bloc.boundingBox(), main.locator(".product__details").boundingBox()]);
    expect(tete!.y).toBeGreaterThanOrEqual(actions!.y + actions!.height - 1);
    expect(tete!.y - (actions!.y + actions!.height)).toBeLessThan(80);
    expect(rubriques!.y).toBeGreaterThanOrEqual(tete!.y + tete!.height - 1);
    // le lien discret vers les étapes, une vraie cible au doigt (zone sensible de 44 px au moins)
    const lien = bloc.getByRole("link", { name: fiche.surDemande.lien });
    await expect(lien).toHaveAttribute("href", "/sur-commande#etapes");
    await lien.scrollIntoViewIfNeeded();
    const b = (await lien.boundingBox())!;
    for (const y of [b.y + b.height / 2 - 22, b.y + b.height / 2 + 22]) {
      expect(await page.evaluate(([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest("a[href='/sur-commande#etapes']")), [b.x + b.width / 2, y])).toBe(true);
    }
    await lien.click();
    await expect(page).toHaveURL(/\/sur-commande#etapes$/);
    await expect(page.locator("#etapes")).toBeInViewport();
    await expect(page.locator("#frise-etapes > li").first()).toBeVisible();
  });

  test("téléphone : le bloc reste compact, sans débordement, et la règle accompagne « Trouver ma taille »", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await open(page, "/boutique/body-aura");
    const bloc = page.locator("main div", { has: page.getByRole("heading", { level: 2, name: fiche.pourVous.titre }) }).last();
    expect((await bloc.boundingBox())!.height).toBeLessThan(420);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await expect(page.locator("main").getByRole("button", { name: catalogue.taille.trouver }).first().locator("svg[aria-hidden='true']")).toHaveCount(1);
  });

  test("galerie : une seule légende par photo, jamais coupée au bord du téléphone (08/12)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "/boutique/robe-odessa");
    await expect(page.locator(".gallery__count")).toHaveText(/^1 \/ \d+$/);
    // toute légende visible de la galerie tient dans l'écran (celles des photos voisines sont effacées)
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>(".gallery .loupe__caption")]
            .filter((el) => getComputedStyle(el).opacity !== "0")
            .map((el) => el.getBoundingClientRect())
            .every((r) => r.left >= 0 && r.right <= innerWidth),
        ),
      )
      .toBe(true);
    // ordinateur : une seule légende sous la loupe, et plus de mention « visuel provisoire » (19/12)
    await page.setViewportSize({ width: 1440, height: 900 });
    const loupe = page.locator(".gallery__slide--loupe");
    if (await loupe.count()) await expect(loupe.locator("figure > figcaption")).toHaveCount(1);
    await expect(page.locator(".gallery").getByText(/visuel provisoire/i)).toHaveCount(0);
  });

  // demande du 22/12 : « alterne le noir et blanc en fond quand on défile la page »
  test("fiche : le fond passe au noir à « Créée pour vous », revient au blanc, puis finit dans le noir", async ({ page }) => {
    await open(page, "/boutique/robe-sienna");
    const html = page.locator("html");
    const fond = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const bouton = page.locator(".product .btn--solid").first();
    const auMilieu = (selecteur: string) => page.locator(selecteur).first().evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight / 2 + 48, behavior: "instant" }));
    await expect.poll(fond).toBe("rgb(255, 255, 255)");
    await auMilieu("[data-soir]");
    await expect(html).toHaveAttribute("data-ambiance", "sombre");
    await expect.poll(fond).toBe("rgb(10, 10, 10)");
    // le bouton suit le fond : clair sur le noir
    await expect(bouton).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await auMilieu("#look-title");
    await expect(html).toHaveAttribute("data-ambiance", "clair");
    await expect.poll(fond).toBe("rgb(255, 255, 255)");
    await auMilieu(".site-footer");
    await expect.poll(fond).toBe("rgb(10, 10, 10)");
    // en remontant tout en haut, la fiche redevient blanche et rien ne reste bloqué
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect.poll(fond).toBe("rgb(255, 255, 255)");
    await expect(bouton).toHaveCSS("background-color", "rgb(10, 10, 10)");
    await expect(html).not.toHaveAttribute("data-ambiance-glisse");
  });

  // demande du 22/12 : « des petites animations quand on survole les tailles »
  test("fiche : au survol d'une taille, l'encre monte dans la pastille, puis redescend", async ({ page }) => {
    await open(page, "/boutique/robe-sienna");
    const tailles = page.locator("main .size-picker .chip");
    const m = tailles.nth(2);
    await expect(m).toHaveCSS("background-size", "100% 0%");
    await m.hover();
    await expect(m).toHaveCSS("background-size", "100% 100%");
    await expect(m).toHaveCSS("color", "rgb(255, 255, 255)");
    await tailles.nth(4).hover();
    await expect(m).toHaveCSS("background-size", "100% 0%");
    await expect(m).toHaveCSS("color", "rgb(10, 10, 10)");
    // la taille choisie reste remplie quand la souris s'en va
    await m.click();
    await page.mouse.move(0, 0);
    await expect(m).toHaveCSS("background-size", "100% 100%");
  });

  // photos envoyées par la créatrice le 22/12 : la pièce seule sur fond blanc, après la photo portée
  for (const [piece, portee, seule] of [
    ["robe-sienna", "sienna-1", "sienna-seule"],
    ["top-kira", "kira-1", "kira-seul"],
    ["body-gaia", "gaia-1", "gaia-seul"],
    ["robe-aria", "aria-1", "aria-seule"],
    ["top-evina", "evina-1", "evina-seul"],
  ]) {
    test(`${piece} : la pièce portée d'abord, puis la pièce seule sur fond blanc`, async ({ page }) => {
      await open(page, `/boutique/${piece}`);
      const photos = page.locator(".gallery__slide--image img");
      await expect(photos.nth(0)).toHaveAttribute("src", new RegExp(portee));
      await expect(photos.nth(1)).toHaveAttribute("src", new RegExp(seule));
      await photos.nth(1).scrollIntoViewIfNeeded();
      await expect.poll(() => photos.nth(1).evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    });
  }

  test("version anglaise : « Made for you », le lien reste dans la langue", async ({ browser }) => {
    // le site suit la langue de l'appareil : un appareil réglé en anglais
    const ctx = await browser.newContext({ locale: "en-GB", viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await open(page, "/en/boutique/body-aura");
    const titre = page.getByRole("heading", { level: 2, name: "Made for you" });
    await expect(titre).toBeVisible();
    await expect(page.locator("main [data-delai]")).toHaveText(/^Making time: \d+\s+to\s+\d+\s+weeks, before dispatch\.$/);
    await expect(page.locator("main").getByRole("link", { name: "Discover the making" })).toHaveAttribute("href", "/en/sur-commande#etapes");
    await ctx.close();
  });

  test("nom dans la police des textes, prix, pastille, pièce faite à l'unité, délai, commande sur demande, guide des tailles, sans série ni stock", async ({ page }) => {
    await open(page, "/boutique/body-aura");
    const h1 = page.getByRole("heading", { level: 1, name: "Le body Aura" });
    await expect(h1).toBeVisible();
    // nom de la pièce dans la police des textes, comme sur la maquette (Mulish) ; jamais la police des titres
    await expect(h1).toHaveCSS("font-family", /^mulish, "mulish Fallback", /);
    await expect(h1).toHaveCSS("font-style", "normal");
    const main = page.locator("main");
    await expect(main.locator(".product__price")).toHaveText(/^70\s€$/);
    await expect(main.locator(".badge", { hasText: catalogue.nouveau }).first()).toBeVisible();
    // faite à l'unité, dit sous le prix et accordé au nom (23/12)
    await expect(main.locator("[data-unite]")).toHaveText(catalogue.unite.masculin);
    // fiche allégée (retour du 01/11 : « trop de texte, brouillon ») : la taille et le bouton, puis le
    // bloc « Créée pour vous » (cahier du 23/11) où le délai de confection est dit une seule fois,
    // jamais comme un délai total ; tout le reste dans des rubriques fermées
    await expect(main.locator("[data-delai]")).toHaveCount(1);
    await expect(main.locator("[data-delai]")).toHaveText(/^Délai de confection\s:\s\d+(\s+à\s+\d+)?\s+semaines?, avant l’expédition\.$/);
    await expect(main.getByText(/délai de fabrication/i)).toHaveCount(0);
    await expect(main.getByText(catalogue.surDemande.ethique)).toHaveCount(0);
    await expect(main.locator(".product__details details[open]")).toHaveCount(0);
    const fabrication = main.locator("details", { has: page.locator("summary", { hasText: catalogue.fabrication.titre }) });
    await fabrication.locator("summary").click();
    await expect(fabrication.getByText(catalogue.fabrication.certificatTexte)).toBeVisible();
    // « Coupe et taille » retirée (cahier du 10/11) : trois rubriques seulement, et la coupe, le guide
    // complet et le mot à la créatrice dans la fenêtre du guide des tailles, à côté des tailles
    // (plus de prise de rendez-vous depuis le 14/12 : le conseil passe par la page Contact)
    await expect(main.locator("details summary", { hasText: /Coupe et taille/ })).toHaveCount(0);
    await expect(main.locator("details summary", { hasText: fiche.sections.piece }).first()).toBeVisible();
    await expect(main.locator("details summary", { hasText: fiche.sections.matieres }).first()).toBeVisible();
    await main.getByRole("button", { name: catalogue.taille.trouver }).first().click();
    const guide = page.getByRole("dialog", { name: catalogue.taille.guideTitre });
    await expect(guide).toBeVisible();
    await expect(guide.getByRole("link", { name: fiche.mesures.lien })).toHaveAttribute("href", "/guide-des-tailles");
    await expect(guide.getByRole("link", { name: fiche.conseil.lien })).toHaveAttribute("href", "/contact");
    await page.keyboard.press("Escape");
    // plus de mention « visuel provisoire » sous les photos (demande de la créatrice du 19/12)
    await expect(main.getByText(/visuel provisoire/i)).toHaveCount(0);

    // photos à angles droits, comme les cartes de la collection (refonte du 05/12)
    const radius = await main.locator(".gallery .media").first().evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    expect(radius).toBe(0);

    // plus de numéro d'édition, de série ni de stock
    await expect(main.getByText(/N° \d+ \/ \d+|édition limitée|série numérotée|pièces? restantes?|en stock|épuisée?|liste d’attente/i)).toHaveCount(0);

    // livraison et retours : ce que disent les CGV officielles, aucune promesse de livraison offerte
    await main.locator("summary", { hasText: fiche.sections.livraison }).click();
    await expect(main.getByText(plain(fiche.livraison), { exact: false })).toBeVisible();
    await expect(main.getByText(/livraison offerte/i)).toHaveCount(0);
    await expect(main.locator(".atelier-note")).toHaveCount(0);
  });
});

/** Photo manquée (22/12, capture de la créatrice : trois cases vides et un « ? » dans Safari). */
test.describe("Photo manquée, photo redemandée", () => {
  const PHOTOS = /\/media\/img\/(aura-1|odessa-1|sienna-1)(-\d+)?\.webp/;
  const cassees = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>("main .product-card__media > .media:first-child img")].filter((i) => i.currentSrc && i.complete && !i.naturalWidth).length);
  const chargees = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>("main .product-card__media > .media:first-child img")].filter((i) => /aura-1|odessa-1|sienna-1/.test(i.currentSrc) && i.naturalWidth > 0).length);

  test("une coupure de quelques secondes : les photos reviennent seules", async ({ page }) => {
    await acceptCookies(page);
    const refus = new Map<string, number>();
    await page.route(PHOTOS, (route) => {
      const photo = route.request().url().match(PHOTOS)![1];
      const n = refus.get(photo) ?? 0;
      refus.set(photo, n + 1);
      return n < 2 ? route.abort("connectionreset") : route.continue();
    });
    await page.goto("/collections/hypnotic-lace");
    await waitForHydration(page);
    await card(page, "robe-sienna").scrollIntoViewIfNeeded();
    await expect.poll(() => refus.size).toBe(3);
    // en attendant, jamais l'icône du navigateur
    await expect(page.locator("main img[data-panne]").first()).toHaveCSS("opacity", "0");
    await expect.poll(() => chargees(page), { timeout: 15_000 }).toBe(3);
    await expect(page.locator("main img[data-panne]")).toHaveCount(0);
    expect(await cassees(page)).toBe(0);
  });

  test("une longue coupure : les photos reviennent avec le réseau, sans recharger la page", async ({ page }) => {
    test.setTimeout(60_000);
    await acceptCookies(page);
    let coupe = true;
    await page.route(PHOTOS, (route) => (coupe ? route.abort("internetdisconnected") : route.continue()));
    await page.goto("/collections/hypnotic-lace");
    await waitForHydration(page);
    await card(page, "robe-sienna").scrollIntoViewIfNeeded();
    await expect(page.locator("main img[data-panne]")).toHaveCount(3);
    // tous les essais épuisés
    await page.waitForTimeout(10_000);
    await expect(page.locator("main img[data-panne]")).toHaveCount(3);
    coupe = false;
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect.poll(() => chargees(page), { timeout: 10_000 }).toBe(3);
    await expect(page.locator("main img[data-panne]")).toHaveCount(0);
  });
});

test.describe("Vos dernières pièces regardées (23/12)", () => {
  const titre = catalogue.regardees.titre;
  const voir = async (page: Page, handles: string[]) => {
    for (const h of handles) {
      await page.goto(`/boutique/${h}`);
      await waitForHydration(page);
      // la pièce est retenue une fois la page prête : jamais avant l'accord
      await page.waitForTimeout(300);
    }
  };

  test("avec l’accord « personnalisation » : trois au plus, jamais la pièce ouverte ni celles déjà proposées ; oubliées au retrait", async ({ page }) => {
    await acceptCookies(page);
    const value = encodeConsent({ id: "e2etests02", analytics: false, personalization: true, advertising: false, date: Date.now(), policy: CONSENT_POLICY_VERSION });
    await page.context().addCookies([{ name: CONSENT_COOKIE, value, url: test_base() }]);
    await voir(page, ["robe-odessa", "body-aura", "robe-aria", "robe-sienna"]);
    const rangee = page.getByRole("region", { name: titre });
    await rangee.scrollIntoViewIfNeeded();
    const liens = await rangee.locator("li h3 a, li a").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!.split("/").pop()))]);
    expect(liens.length).toBeGreaterThan(0);
    expect(liens.length).toBeLessThanOrEqual(3);
    expect(liens).not.toContain("robe-sienna");
    const proposees = await page.locator('section[aria-labelledby="look-title"] li a').evaluateAll((as) => as.map((a) => a.getAttribute("href")!.split("/").pop()));
    expect(liens.filter((h) => proposees.includes(h))).toEqual([]);
    // « Mes envies » : de la dernière regardée à la plus ancienne
    await page.goto("/liste-envies");
    const premiere = page.getByRole("region", { name: titre }).locator("li").first();
    await expect(premiere.locator('a[href="/boutique/robe-sienna"]').first()).toBeVisible();
    // l'accord retiré : la rangée part, et ce que l'appareil retenait aussi
    await page.locator("footer").getByRole("button", { name: "Gérer mes cookies" }).click();
    await page.getByRole("region", { name: "Cookies" }).getByRole("button", { name: "Tout refuser" }).click();
    await expect(page.getByRole("region", { name: titre })).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("awrea_seen"))).toBeNull();
  });

  test("sans accord : rien n’est retenu ni montré", async ({ page }) => {
    await acceptCookies(page);
    await voir(page, ["robe-odessa", "robe-sienna"]);
    expect(await page.evaluate(() => localStorage.getItem("awrea_seen"))).toBeNull();
    await page.goto("/liste-envies");
    await waitForHydration(page);
    await expect(page.getByRole("region", { name: titre })).toHaveCount(0);
  });
});
