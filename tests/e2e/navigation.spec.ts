import { expect, test, type Page } from "@playwright/test";
import { acceptCookies, waitForHydration } from "./helpers";

/** Navigation principale de l'en-tête (tablette et ordinateur). */
const mainNav = (page: Page) => page.locator(".site-header").getByRole("navigation", { name: "Navigation principale" });

test.describe("En-tête de la maquette : logo centré, navigation centrée dessous", () => {
  test("quatre entrées en Mulish, Accueil souligné, logo et navigation centrés", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/");
    const nav = mainNav(page);
    const entries = nav.locator(".site-nav__list > li > :is(a, button)");
    const labels = (await entries.allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
    // « Mon Panier » a quitté la navigation pour une icône à droite (demande du 14/12)
    expect(labels).toEqual(["Accueil", "La marque", "Collections", "Contact"]);
    await expect(nav.getByRole("link", { name: "Accueil" })).toHaveAttribute("aria-current", "page");
    // deux menus déroulants, chacun avec son chevron dessiné (aucun signe des polices)
    await expect(nav.locator("button[aria-expanded] svg.chevron")).toHaveCount(2);
    // la pile des textes (Mulish, choix de la créatrice du 28/11), en Regular, sans interlettrage ajouté
    const nav0 = await entries.first().evaluate((el) => ({ f: getComputedStyle(el).fontFamily, w: getComputedStyle(el).fontWeight, l: getComputedStyle(el).letterSpacing }));
    expect(nav0.f).toMatch(/^mulish, "mulish Fallback", /);
    expect(nav0.w).toBe("400");
    expect(nav0.l).toMatch(/^(normal|0px)$/);

    const width = await page.evaluate(() => document.documentElement.clientWidth);
    const logo = (await page.locator(".site-header__logo").boundingBox())!;
    const list = (await nav.locator(".site-nav__list").boundingBox())!;
    expect(Math.abs(logo.x + logo.width / 2 - width / 2)).toBeLessThan(2);
    expect(Math.abs(list.x + list.width / 2 - width / 2)).toBeLessThan(2);
    expect(list.y).toBeGreaterThan(logo.y + logo.height - 1); // la navigation sous le logo
    await expect(page.getByRole("link", { name: "Awrea Paris, page d’accueil" })).toHaveCount(1);
    // capture de la créatrice (01/11, Safari) : chaque dessin du logo de l'en-tête a sa propre
    // hauteur (--logo-h), jamais 100 % de son parent, que Safari ne convertit pas en largeur
    const heights = await page.locator(".site-header .logo-mask").evaluateAll((els) => els.map((e) => getComputedStyle(e).getPropertyValue("--logo-h").trim()));
    expect(heights.length).toBeGreaterThan(0);
    for (const h of heights) expect(h).not.toBe("");
    expect(logo.width).toBeGreaterThan(logo.height * 2);
  });

  test("à droite, « Rechercher » puis les petites icônes de compte, d’envies et de panier (07/12 et 14/12)", async ({ page }) => {
    await acceptCookies(page);
    for (const [largeur, mot] of [
      [1440, true],
      [1024, false],
      [768, false],
    ] as const) {
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto("/la-maison");
      const header = page.locator(".site-header");
      const rechercher = header.getByRole("button", { name: "Rechercher" });
      const compte = header.getByRole("link", { name: "Compte", exact: true });
      const envies = header.getByRole("link", { name: /^Mes envies\s*: 0 pièce/ });
      const panier = header.getByRole("button", { name: /^Panier\s*: 0 pièce/ });
      await expect(compte).toHaveAttribute("href", "/compte");
      await expect(envies).toHaveAttribute("href", "/liste-envies");
      // icônes seules, sans mot ni nombre tant que le panier et les envies sont vides
      for (const icone of [envies, panier]) {
        await expect(icone.locator("svg")).toBeVisible();
        await expect(icone).not.toContainText(/\S/);
      }
      // l'icône seule, au fil, à la couleur du texte ; le mot « Rechercher » sur grand écran, la loupe ailleurs
      await expect(compte.locator("svg")).toBeVisible();
      await expect(compte).not.toContainText(/\S/);
      await expect(rechercher.locator(".site-header__search-mot")).toBeVisible({ visible: mot });
      await expect(rechercher.locator("svg")).toBeVisible({ visible: !mot });
      // dans l'ordre, sans toucher la navigation : la même respiration au moins qu'entre deux entrées
      const ecart = await mainNav(page).locator(".site-nav__list").evaluate((el) => parseFloat(getComputedStyle(el).columnGap));
      const [n, r, c, e, p] = await Promise.all([mainNav(page).locator(".site-nav__list > li").last().boundingBox(), rechercher.boundingBox(), compte.boundingBox(), envies.boundingBox(), panier.boundingBox()]);
      expect(r!.x - (n!.x + n!.width), `${largeur} px`).toBeGreaterThanOrEqual(ecart);
      expect(c!.x).toBeGreaterThan(r!.x + r!.width);
      expect(e!.x).toBeGreaterThan(c!.x + c!.width);
      expect(p!.x).toBeGreaterThan(e!.x + e!.width);
      expect(await page.locator(".site-header__inner").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    await page.locator(".site-header").getByRole("link", { name: "Compte", exact: true }).click();
    await expect(page).toHaveURL(/\/compte$/);
  });

  test("menus déroulants au clavier : Entrée ouvre, Tab parcourt, Échap referme et rend le focus", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/contact");
    await waitForHydration(page);
    const nav = mainNav(page);
    const marque = nav.getByRole("button", { name: "La marque" });
    await expect(nav.getByRole("link", { name: "Contact" })).toHaveAttribute("aria-current", "page");

    await marque.focus();
    await page.keyboard.press("Enter");
    await expect(marque).toHaveAttribute("aria-expanded", "true");
    const sous = nav.locator(`[id="${await marque.getAttribute("aria-controls")}"]`);
    // « La marque » réunit À propos et les deux pages du savoir-faire (22/12)
    await expect(sous.getByRole("link", { name: "À propos" })).toHaveAttribute("href", "/la-maison");
    await expect(sous.getByRole("link", { name: "Étapes de confection" })).toHaveAttribute("href", "/sur-commande");
    await expect(sous.getByRole("link", { name: "Le détail du savoir-faire" })).toHaveAttribute("href", "/atelier");
    // plus de prise de rendez-vous (14/12)
    await expect(sous.getByRole("link", { name: "Prendre rendez-vous" })).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(sous.getByRole("link", { name: "À propos" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(marque).toHaveAttribute("aria-expanded", "false");
    await expect(marque).toBeFocused();
    await expect(sous).toBeHidden();

    // Espace ouvre « Collections » ; quitter le menu au clavier le referme
    const collections = nav.getByRole("button", { name: "Collections" });
    await collections.focus();
    await page.keyboard.press(" ");
    await expect(collections).toHaveAttribute("aria-expanded", "true");
    const sousCollections = nav.locator(`[id="${await collections.getAttribute("aria-controls")}"]`);
    await expect(sousCollections.getByRole("link", { name: "Hypnotic Lace", exact: true })).toHaveAttribute("href", "/collections/hypnotic-lace");
    await expect(sousCollections.getByRole("link", { name: "Toutes les collections" })).toHaveAttribute("href", "/collections");
    // Tab parcourt les liens, puis les photos des pièces (la vitrine), puis sort du menu
    const contact = nav.getByRole("link", { name: "Contact" });
    for (let i = 0; i < 16 && !(await contact.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
    await expect(contact).toBeFocused();
    await expect(collections).toHaveAttribute("aria-expanded", "false");

    // un clic ailleurs referme aussi
    await collections.click();
    await expect(collections).toHaveAttribute("aria-expanded", "true");
    await page.mouse.click(1, 1);
    await expect(collections).toHaveAttribute("aria-expanded", "false");
  });

  test("sur le film de l'accueil, toutes les entrées restent blanches ; le sous-menu s'ouvre sur le blanc (19/12)", async ({ page }) => {
    // « les mots sont invisibles quand une vidéo de couleur blanche est derrière » : ni gris ni encre
    // sur le film
    await page.setViewportSize({ width: 1440, height: 900 });
    await acceptCookies(page);
    await page.goto("/");
    await waitForHydration(page);
    const header = page.locator(".site-header");
    await expect(header).toHaveAttribute("data-compact", "false");
    const nav = mainNav(page);
    const blanc = "rgb(255, 255, 255)";
    const couleurs = () => page.locator(".site-header :is(.site-nav__list > li > :is(a, button), .site-header__outils :is(a, button))").evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent).map((e) => getComputedStyle(e).color));
    await expect.poll(async () => [...new Set(await couleurs())]).toEqual([blanc]);
    // le survol d'une entrée ne grise pas les autres, et ne la passe pas à l'encre
    await nav.getByRole("link", { name: "Contact" }).hover();
    await expect.poll(async () => [...new Set(await couleurs())]).toEqual([blanc]);
    const collections = nav.getByRole("button", { name: "Collections" });
    await collections.focus();
    await page.keyboard.press("Enter");
    await expect(collections).toHaveAttribute("aria-expanded", "true");
    const sous = nav.locator(`[id="${await collections.getAttribute("aria-controls")}"]`);
    // le haut de la page et la feuille passent au blanc ensemble, texte à l'encre (« La vitrine », 20/12)
    const feuille = page.locator(".site-header__feuille");
    await expect.poll(() => feuille.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(blanc);
    await expect.poll(() => page.locator(".site-header__band").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(blanc);
    await expect.poll(() => page.locator(".site-header__top").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(blanc);
    const lien = sous.getByRole("link", { name: "Hypnotic Lace", exact: true });
    await expect.poll(() => lien.evaluate((el) => getComputedStyle(el).color)).not.toBe(blanc);
    await expect.poll(() => collections.evaluate((el) => getComputedStyle(el).color)).not.toBe(blanc);
    // refermé, tout redevient blanc sur le film
    await page.keyboard.press("Escape");
    await expect(collections).toHaveAttribute("aria-expanded", "false");
    await expect.poll(async () => [...new Set(await couleurs())]).toEqual([blanc]);
    await expect.poll(() => page.locator(".site-header__band").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  });

  test("« La vitrine » : au survol, les liens puis les pièces par prix ou les étapes ; d'une entrée à l'autre sans refermer (20/12)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await acceptCookies(page);
    await page.goto("/contact");
    await waitForHydration(page);
    const nav = mainNav(page);
    const header = page.locator(".site-header");
    const collections = nav.getByRole("button", { name: "Collections" });
    const laMarque = nav.getByRole("button", { name: "La marque" });

    // la souris qui ne fait que traverser n'ouvre rien ; posée un instant sur l'entrée, le menu s'ouvre
    await collections.hover();
    await expect(collections).toHaveAttribute("aria-expanded", "true");
    await expect(header).toHaveAttribute("data-ouvert", "true");
    const panneau = nav.locator(`[id="${await collections.getAttribute("aria-controls")}"]`);
    await expect(panneau).toBeVisible();

    // les pièces, du plus petit prix au plus grand, avec leur nom et leur prix, menant à leur fiche
    const cartes = panneau.locator(".site-nav__carte");
    await expect(cartes.first()).toBeVisible();
    const prix = await cartes.evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent).map((e) => Number((e.querySelector(".site-nav__prix")?.textContent ?? "").replace(/[^\d,]/g, "").replace(",", "."))));
    expect(prix.length).toBeGreaterThan(2);
    expect(prix.length).toBeLessThanOrEqual(7);
    expect(prix).toEqual([...prix].sort((a, b) => a - b));
    await expect(cartes.first()).toHaveAttribute("href", /^\/boutique\//);
    // aucun titre répété : le mot de la navigation sert de titre
    await expect(panneau.getByText("Collections", { exact: true })).toHaveCount(0);
    // le nom de la collection au-dessus de ses pièces, lien vers sa page (21/12)
    await expect(panneau.locator(".site-nav__titre")).toHaveText("Collection Hypnotic Lace");
    await expect(panneau.locator(".site-nav__titre")).toHaveAttribute("href", "/collections/hypnotic-lace");
    // au survol d'une photo, elle s'approche, son nom passe à l'encre et les autres pâlissent (20/12)
    await cartes.nth(1).hover();
    await expect.poll(() => cartes.nth(0).locator(".site-nav__photo").evaluate((el) => getComputedStyle(el).opacity)).toBe("0.4");
    await expect.poll(() => cartes.nth(1).locator(".site-nav__photo").evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    await expect.poll(() => cartes.nth(1).locator(".site-nav__photo img").evaluate((el) => getComputedStyle(el).scale)).toBe("1.05");
    await expect(collections).toHaveAttribute("aria-expanded", "true");

    // vers « La marque » : la feuille reste ouverte, seul son contenu change ; ses trois liens seuls,
    // au milieu (21/12 : « juste les titres qui sont à gauche, en plein milieu »)
    await laMarque.hover();
    await expect(laMarque).toHaveAttribute("aria-expanded", "true");
    await expect(collections).toHaveAttribute("aria-expanded", "false");
    await expect(header).toHaveAttribute("data-passage", "true");
    const etapes = nav.locator(`[id="${await laMarque.getAttribute("aria-controls")}"]`);
    const confection = etapes.getByRole("link", { name: "Étapes de confection" });
    await expect(confection).toBeVisible();
    await expect(etapes.getByRole("link", { name: "Le détail du savoir-faire" })).toBeVisible();
    await expect(etapes.locator(".site-nav__etape")).toHaveCount(0);
    await expect(etapes.getByText("La sélection", { exact: true })).toHaveCount(0);
    await expect(etapes.locator("img")).toHaveCount(0);
    await expect(etapes.locator(".site-nav__prix")).toHaveCount(0);
    // côte à côte (« je les aurais mis l'un à côté de l'autre »), ensemble au milieu de la feuille
    const boites = await Promise.all(["À propos", "Étapes de confection", "Le détail du savoir-faire"].map((name) => etapes.getByRole("link", { name }).boundingBox()));
    const feuille = (await etapes.boundingBox())!;
    const [propos, lien, detail] = boites.map((b) => b!);
    for (const b of [lien, detail]) expect(Math.abs(b.y - propos.y)).toBeLessThan(2);
    expect(lien.x).toBeGreaterThan(propos.x + propos.width);
    expect(detail.x).toBeGreaterThan(lien.x + lien.width);
    expect(Math.abs((propos.x + detail.x + detail.width) / 2 - (feuille.x + feuille.width / 2))).toBeLessThan(2);

    // la souris quitte la navigation vers la page : tout s'efface ensemble
    await page.mouse.move(720, 880, { steps: 6 });
    await expect(laMarque).toHaveAttribute("aria-expanded", "false");
    await expect(header).not.toHaveAttribute("data-ouvert", /.*/);
    await expect(etapes).toBeHidden();
    await expect.poll(() => page.locator(".site-header__feuille").evaluate((el) => getComputedStyle(el).opacity)).toBe("0");

    // une photo mène à sa pièce, et le menu se referme
    await collections.hover();
    await expect(collections).toHaveAttribute("aria-expanded", "true");
    const premiere = cartes.first();
    const adresse = (await premiere.getAttribute("href"))!;
    await premiere.click();
    await expect(page).toHaveURL(new RegExp(`${adresse}$`));
    await expect(collections).toHaveAttribute("aria-expanded", "false");
  });

  test("au-dessus d'une section noire, le sous-menu s'ouvre sur le blanc avec la bande, texte à l'encre (20/12)", async ({ page }) => {
    // « la barre noire des sous-menus, on peut pas faire autre chose ? » : les sections noires restent,
    // le menu déroulant ne devient plus une bande noire
    await page.setViewportSize({ width: 1440, height: 900 });
    await acceptCookies(page);
    await page.goto("/");
    await waitForHydration(page);
    const blanc = "rgb(255, 255, 255)";
    const noir = "rgb(10, 10, 10)";
    const soir = page.locator("main section", { has: page.locator("#accueil-collection") });
    await soir.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(page.locator("html")).toHaveAttribute("data-ambiance", "sombre");
    const header = page.locator(".site-header");
    await expect(header).toHaveAttribute("data-compact", "true");
    const bande = page.locator(".site-header__band");
    await expect.poll(() => bande.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(noir);
    const nav = mainNav(page);
    // ouvert d'un clic de souris à sa place, sans faire défiler : la page reste au moment du soir
    const collections = nav.getByRole("button", { name: "Collections" });
    const boite = (await collections.boundingBox())!;
    const cliquer = () => page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2);
    await cliquer();
    await expect(collections).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("html")).toHaveAttribute("data-ambiance", "sombre");
    const sous = nav.locator(`[id="${await collections.getAttribute("aria-controls")}"]`);
    await expect.poll(() => page.locator(".site-header__feuille").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(blanc);
    await expect.poll(() => bande.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(blanc);
    // les entrées et les sous-entrées se lisent sur le blanc comme sur une page blanche (encre et gris
    // taupe), plus en blanc sur noir
    await expect.poll(() => collections.evaluate((el) => getComputedStyle(el).color)).not.toBe(blanc);
    await expect.poll(() => sous.getByRole("link", { name: "Hypnotic Lace", exact: true }).evaluate((el) => getComputedStyle(el).color)).not.toBe(blanc);
    // refermé, la bande retrouve le noir de la section
    await cliquer();
    await expect(collections).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("html")).toHaveAttribute("data-ambiance", "sombre");
    await expect.poll(() => bande.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(noir);
  });

  test("« Rechercher une pièce » ouvre la recherche ; l'icône du panier ouvre le tiroir, celle des envies mène à la liste", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique");
    await waitForHydration(page);
    const nav = mainNav(page);
    await nav.getByRole("button", { name: "Collections" }).click();
    await nav.getByRole("button", { name: "Rechercher une pièce" }).click();
    const recherche = page.getByRole("dialog", { name: "Recherche" });
    await expect(recherche).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(recherche).toBeHidden();

    const header = page.locator(".site-header");
    await header.getByRole("button", { name: /^Panier\s*: 0 pièce/ }).click();
    await expect(page.locator("dialog.drawer")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog.drawer")).toBeHidden();
    await header.getByRole("link", { name: /^Mes envies\s*: 0 pièce/ }).click();
    await expect(page).toHaveURL(/\/liste-envies$/);
  });

  test("au défilement, en-tête compact : le monogramme et la même navigation", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique");
    await waitForHydration(page);
    const header = page.locator(".site-header");
    await expect(header).toHaveAttribute("data-compact", "false");
    await expect(page.locator(".site-header__mark")).toBeHidden();
    await page.mouse.wheel(0, 1200);
    await expect(header).toHaveAttribute("data-compact", "true");
    await expect(page.locator(".site-header__mark-mini")).toBeVisible();
    await expect(page.locator(".site-header__logo")).not.toBeInViewport();
    const nav = mainNav(page);
    await expect(nav.getByRole("button", { name: "Collections" })).toBeInViewport();
    const box = (await nav.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(96);
  });

  test("fondu entre les pages : un clic pendant que le voile se retire n'est jamais perdu", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/");
    await waitForHydration(page);
    const nav = mainNav(page);
    await nav.getByRole("link", { name: "Contact" }).click();
    // la page suivante est affichée et le voile commence à se retirer : on clique aussitôt ailleurs
    await page.waitForFunction(() => location.pathname === "/contact" && document.querySelector<HTMLElement>(".page-fade")?.dataset.state === "idle");
    await nav.getByRole("link", { name: "Accueil" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(nav.getByRole("link", { name: "Accueil" })).toHaveAttribute("aria-current", "page");
  });

  test("« / » ouvre la recherche ; résultats instantanés, page complète avec Entrée", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique");
    await waitForHydration(page);
    await page.keyboard.press("/");
    const dialog = page.getByRole("dialog", { name: "Recherche" });
    await expect(dialog).toBeVisible();
    const input = dialog.getByLabel("Rechercher");
    await expect(input).toBeFocused();
    await input.pressSequentially("dentel");
    await expect(dialog.getByRole("heading", { name: /Pièces/ })).toBeVisible();
    await expect(dialog.locator(".search__piece").first()).toBeVisible();
    // le reste de la page est inerte pendant la recherche
    expect(await page.evaluate(() => document.getElementById("contenu")?.closest("[inert]") !== null)).toBe(true);
    await input.fill("retours");
    await input.press("Enter");
    await expect(page).toHaveURL(/\/recherche\?q=retours/);
    await expect(page.locator("main").getByRole("status")).toContainText("résultat");
    await expect(page.getByRole("link", { name: /Livraison & retours/ }).first()).toBeVisible();
    // Échap referme ; la page redevient interactive
    await page.keyboard.press("/");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(() => document.getElementById("contenu")?.closest("[inert]") === null)).toBe(true);
  });

  test("recherche sans JavaScript : la page /recherche répond seule", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto("/recherche?q=robe");
    await expect(page.locator(".search__piece").first()).toBeVisible();
    await ctx.close();
  });
});

test.describe("Téléphone : Menu, logo au centre, compte, envies et panier ; menu plein écran", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("bouton Menu à gauche, logo au centre, compte, envies et panier à droite ; le menu reprend les quatre entrées", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/la-maison");
    await waitForHydration(page);
    const menuButton = page.getByRole("button", { name: "Menu" });
    const mark = page.locator(".site-header__mark");
    const cart = page.getByRole("button", { name: /^Panier\s*: 0 pièce/ });
    // la petite icône de compte (07/12), puis les envies et le panier en icônes (14/12)
    const account = page.locator(".site-header").getByRole("link", { name: "Compte", exact: true });
    const envies = page.locator(".site-header").getByRole("link", { name: /^Mes envies\s*: 0 pièce/ });
    await expect(account).toHaveAttribute("href", "/compte");
    const [m, l, a, e, c] = await Promise.all([menuButton.boundingBox(), mark.boundingBox(), account.boundingBox(), envies.boundingBox(), cart.boundingBox()]);
    expect(m!.x + m!.width).toBeLessThan(l!.x);
    expect(l!.x + l!.width).toBeLessThan(a!.x);
    expect(a!.x + a!.width).toBeLessThan(e!.x);
    expect(e!.x + e!.width).toBeLessThan(c!.x);
    // chaque icône se touche jusqu'au milieu de l'espace qui la sépare de sa voisine, sans déborder
    const touche = (x: number, y: number, classe: string) => page.evaluate(([x, y, classe]) => Boolean(document.elementFromPoint(Number(x), Number(y))?.closest(String(classe))), [x, y, classe] as const);
    for (const [b, classe] of [
      [a!, ".site-header__account"],
      [e!, ".site-header__envies"],
      [c!, ".site-header__cart"],
    ] as const) {
      for (const x of [b.x - 7, b.x + b.width + 7]) expect(await touche(x, b.y + b.height / 2, classe), classe).toBe(true);
    }
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    expect(Math.abs(l!.x + l!.width / 2 - width / 2)).toBeLessThan(2);
    await expect(mainNav(page)).toBeHidden();
    // tout tient sur une ligne à 360 px
    expect(await page.locator(".site-header__inner").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

    await menuButton.click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();
    await expect(page.locator("#site-menu")).toHaveAttribute("data-open", "true");
    // ouvert au doigt ou à la souris, le menu reçoit lui-même le focus : aucun cadre sur « Accueil »
    // (07/12) ; au clavier, la première entrée (tests/e2e/a11y.spec.ts)
    await expect(page.locator("#site-menu")).toBeFocused();
    await expect(menu).toHaveCSS("outline-style", "none");
    await expect(menu.getByRole("link", { name: "Accueil" })).toHaveCSS("font-family", /^mulish, /);
    for (const name of ["La marque", "Collections"]) await expect(menu.getByRole("button", { name, exact: true })).toHaveAttribute("aria-expanded", "false");
    await expect(menu.getByRole("button", { name: "Mon Panier", exact: true })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
    const collections = menu.getByRole("button", { name: "Collections" });
    await collections.click();
    await expect(collections).toHaveAttribute("aria-expanded", "true");
    await expect(menu.getByRole("link", { name: "Hypnotic Lace" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(page.locator("#site-menu")).toHaveAttribute("data-open", "false");
    await expect(menuButton).toBeFocused();

    // le panier s'ouvre par son icône
    await cart.click();
    await expect(page.locator("dialog.drawer")).toBeVisible();
  });

  test("une pièce au panier : le nombre à côté de l'icône ne touche jamais le logo ; l'icône de compte lui cède la place sous 480 px", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique/body-aura");
    await waitForHydration(page);
    await page.locator(".product-form .chip").first().click();
    await page.locator(".product-form__actions").getByRole("button", { name: "Ajouter au panier" }).click();
    await expect(page.locator("dialog.drawer")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog.drawer")).toBeHidden();
    const account = page.locator(".site-header").getByRole("link", { name: "Compte", exact: true });
    for (const width of [360, 375, 390, 414, 430, 600]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(page.locator(".site-header__cart .site-header__count")).toHaveText("1");
      const [l, o] = await Promise.all([page.locator(".site-header__mark").boundingBox(), page.locator(".site-header__outils").boundingBox()]);
      expect(o!.x - (l!.x + l!.width), `${width} px`).toBeGreaterThanOrEqual(16);
      if (width < 480) await expect(account, `${width} px`).toBeHidden();
      else await expect(account, `${width} px`).toBeVisible();
    }
    // le compte reste dans le menu
    await page.setViewportSize({ width: 390, height: 800 });
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Mon compte" }).last()).toBeVisible();
  });
});

test.describe("Pied de page de la maquette et lettre de la Maison", () => {
  // depuis le 05/12, le pied de page est noir (chaque page finit le soir) : la pastille Instagram s'inverse
  // depuis le 14/12 (« je veux plus de traits du tout »), le monogramme seul, sans filet dessous
  test("monogramme sans filet, quatre colonnes, Instagram en pastille claire sur le pied de page noir, © Awrea Paris 2026 et paiement sécurisé", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique");
    const footer = page.locator("footer.site-footer");
    await expect(footer.locator(".site-footer__mark")).toBeVisible();
    await expect(footer.locator("hr")).toHaveCount(0);
    const cols = footer.getByRole("navigation", { name: "Pied de page" });
    for (const title of ["La marque", "Service client", "Légal", "Nous suivre"]) await expect(cols.getByRole("heading", { level: 2, name: new RegExp(`^${title}$`, "i") })).toBeVisible();
    const liens: [string, string][] = [
      ["Contact", "/contact"],
      ["À propos", "/la-maison"],
      ["Guide des tailles", "/guide-des-tailles"],
      ["Livraison & retours", "/livraison-retours"],
      ["Suivre ma commande", "/suivi"],
      ["FAQ", "/faq"],
      ["Mentions légales", "/mentions-legales"],
      ["CGV", "/cgv"],
      ["Confidentialité", "/confidentialite"],
    ];
    for (const [name, href] of liens) await expect(cols.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
    const insta = cols.getByRole("link", { name: /Instagram/ });
    await expect(insta).toHaveAttribute("href", "https://www.instagram.com/awrea.paris");
    await expect(insta).toHaveAttribute("target", "_blank");
    await expect(insta).toHaveAttribute("rel", /noopener/);
    await insta.scrollIntoViewIfNeeded();
    await expect.poll(() => footer.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(10, 10, 10)");
    await expect.poll(() => insta.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
    const copy = footer.getByText("© Awrea Paris 2026", { exact: true });
    await expect(copy).toBeVisible();
    // dernière ligne (14/12) : le © à gauche, le paiement sécurisé et ses moyens à droite, sans logo
    const paiement = footer.locator(".site-footer__paiement");
    await expect(paiement.getByText("Paiement sécurisé par Stripe")).toBeVisible();
    // les moyens en logos d'une seule couleur, nommés pour les lecteurs d'écran (14/12)
    const logos = paiement.getByRole("list", { name: "Moyens de paiement acceptés" }).getByRole("img");
    expect(await logos.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))).toEqual(["Visa", "Mastercard", "Apple Pay", "Google Pay", "PayPal"]);
    expect(new Set(await logos.evaluateAll((els) => els.map((e) => getComputedStyle(e).fill))).size).toBe(1);
    const [c, p, r] = await Promise.all([copy.boundingBox(), paiement.boundingBox(), footer.locator(".site-footer__bas").boundingBox()]);
    expect(Math.abs(c!.x - r!.x)).toBeLessThan(2);
    expect(Math.abs(p!.x + p!.width - (r!.x + r!.width))).toBeLessThan(2);

    // « Gérer mes cookies » rouvre les préférences
    await cols.getByRole("button", { name: "Gérer mes cookies" }).click();
    await expect(page.getByRole("region", { name: "Cookies" })).toBeVisible();
  });

  test("accueil : la lettre courte, l'e-mail seul, une seule fois sur la page", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/");
    await waitForHydration(page);
    // une seule version de l'inscription sur le site (visite du 07/12) : l'e-mail et la case
    await expect(page.locator("main form.newsletter input[name=email]")).toHaveCount(1);
    await expect(page.locator("main form.newsletter").locator("input[name=nom], input[name=prenom], input[name=telephone]")).toHaveCount(0);
    await expect(page.locator(".site-footer__news")).toBeHidden();
  });

  test("accueil : « Hypnotic Lace » en entier sur une ligne, dans sa colonne (07/12)", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/");
    const titre = page.locator("#accueil-collection");
    // le nom seul, sans guillemets (demande du 09/12)
    await expect(titre).toHaveText("Hypnotic Lace");
    for (const width of [360, 390, 820, 1024, 1280, 1490, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const m = await titre.evaluate((h) => {
        const r = document.createRange();
        r.selectNodeContents(h);
        const cadre = h.parentElement!.getBoundingClientRect();
        return { lignes: r.getClientRects().length, droite: r.getBoundingClientRect().right, cadre: cadre.right, taille: parseFloat(getComputedStyle(h).fontSize) };
      });
      expect(m.lignes, `une ligne à ${width} px`).toBe(1);
      expect(m.droite, `dans sa colonne à ${width} px`).toBeLessThanOrEqual(m.cadre + 1);
      expect(m.taille, `jamais sous 28 px à ${width} px`).toBeGreaterThanOrEqual(28);
    }
  });

  test("collections : « Hypnotic Lace » jamais coupé, en titre de page comme en titre de section (07/12)", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/collections/hypnotic-lace");
    const nom = page.locator("h1 .split__word", { hasText: "Hypnotic" });
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const m = await nom.evaluate((el) => {
        const h = el.closest("h1")!;
        // une ligne : toutes les lettres du mot sur la même hauteur (le navigateur donne un rectangle par lettre)
        const hauts = new Set(Array.from(el.querySelectorAll(".split__char"), (c) => Math.round(c.getBoundingClientRect().top)));
        return { lignes: hauts.size, droite: el.getBoundingClientRect().right, bord: h.parentElement!.getBoundingClientRect().right, taille: parseFloat(getComputedStyle(h).fontSize) };
      });
      expect(m.lignes, `une ligne à ${width} px`).toBe(1);
      expect(m.droite, `dans la page à ${width} px`).toBeLessThanOrEqual(m.bord + 1);
      expect(m.taille, `jamais sous 28 px à ${width} px`).toBeGreaterThanOrEqual(28);
    }
    await page.goto("/collections");
    const titre = page.locator("#c-hypnotic-lace");
    for (const width of [360, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const m = await titre.evaluate((h) => {
        const r = document.createRange();
        r.selectNodeContents(h);
        return { lignes: r.getClientRects().length, droite: r.getBoundingClientRect().right, cadre: h.parentElement!.getBoundingClientRect().right };
      });
      expect(m.lignes, `une ligne à ${width} px`).toBe(1);
      expect(m.droite, `dans sa colonne à ${width} px`).toBeLessThanOrEqual(m.cadre + 1);
    }
  });

  test("mode Nuit : la page introuvable reste noire, sans aplat ivoire (07/12)", async ({ page }) => {
    await acceptCookies(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/une-adresse-qui-n-existe-pas");
    await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
    await expect.poll(() => page.locator("main > .not-found").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(10, 10, 10)");
  });

  test("lettre compacte du pied de page : e-mail et consentement, erreurs signalées, puis inscription", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique");
    await waitForHydration(page);
    const lettre = page.locator(".site-footer__news");
    await expect(lettre.getByText("Suivez-nous", { exact: true })).toBeVisible();
    await expect(lettre.getByRole("heading", { name: "Soyez informé avant tout le monde" })).toBeVisible();
    // le pied de page ne double jamais les champs Nom et Prénom des formulaires de la page
    await expect(page.locator("footer input[name=nom], footer input[name=prenom]")).toHaveCount(0);
    await lettre.getByRole("button", { name: "M’inscrire" }).click();
    const email = lettre.getByLabel(/^E-mail/);
    await expect(email).toBeFocused();
    for (const champ of [email, lettre.getByRole("checkbox")]) await expect(champ).toHaveAttribute("aria-invalid", "true");
    await expect(lettre.getByText("Cochez la case pour recevoir la lettre de la Maison.")).toBeVisible();

    await email.fill(`lettre-${Date.now()}@exemple.fr`);
    await lettre.getByRole("checkbox", { name: /Oui je souhaite m’inscrire à la Newsletter/ }).check();
    await lettre.getByRole("button", { name: "M’inscrire" }).click();
    await expect(lettre.getByRole("status")).toContainText("Merci, votre demande est bien notée.");
  });

  test("API de la lettre : Nom, Prénom et E-mail obligatoires, Téléphone facultatif mais vérifié", async ({ request }) => {
    const manque = await request.post("/api/newsletter", { data: { email: "alma@exemple.fr", consent: true } });
    expect(manque.status()).toBe(400);
    expect(await manque.json()).toMatchObject({ error: "invalide", champs: ["nom", "prenom"] });
    // la version compacte du pied de page ne demande que l'e-mail et le consentement
    const compacte = await request.post("/api/newsletter", { data: { formule: "compacte", email: "alma@exemple.fr", consent: false } });
    expect(await compacte.json()).toMatchObject({ error: "invalide", champs: ["consentement"] });
    const telephone = await request.post("/api/newsletter", { data: { nom: "Martin", prenom: "Alma", email: "alma@exemple.fr", telephone: "abc", consent: true } });
    expect(telephone.status()).toBe(400);
    expect((await telephone.json()).champs).toContain("telephone");
    const sansConsentement = await request.post("/api/newsletter", { data: { nom: "Martin", prenom: "Alma", email: "alma@exemple.fr", consent: false } });
    expect((await sansConsentement.json()).champs).toContain("consentement");
  });

  test("mode Nuit automatique : le site suit le réglage de l’appareil, sans flash, et suit ses changements", async ({ page }) => {
    await acceptCookies(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
    // aucun réglage manuel : le mode suit toujours l'appareil
    await expect(page.locator("footer").getByText("Jour", { exact: true })).toHaveCount(0);
    // appliqué par le script de <head>, avant le premier affichage
    await page.goto("/boutique", { waitUntil: "commit" });
    await page.waitForSelector("body");
    await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).not.toBe("rgb(255, 255, 255)"); // jamais de blanc en mode Nuit
    // la pastille Instagram s'inverse : blanc cassé sur fond noir
    await expect.poll(() => page.locator(".site-footer__social").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
    // l'appareil repasse en clair pendant la visite : le site suit aussitôt
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
  });

  // depuis le 05/12 (cahier de la créatrice : « le fond peut évoluer progressivement du blanc vers le noir
  // et inversement »), la page glisse d'une ambiance à l'autre ; en mode Nuit, le moment du soir s'inverse
  test("mode Nuit : les ambiances s'inversent, la section noire du mode Jour passe en ivoire", async ({ page }) => {
    await acceptCookies(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await waitForHydration(page);
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-ambiance", "sombre");
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe("rgb(255, 255, 255)");
    // la section de la collection (noire en mode Jour) au milieu de l'écran : toute la page passe en ivoire, texte noir
    const section = page.locator("main section", { has: page.locator("#accueil-collection") });
    await section.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(html).toHaveAttribute("data-ambiance", "clair");
    await expect.poll(() => section.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
    await expect.poll(() => page.locator("#accueil-collection").evaluate((el) => getComputedStyle(el).color)).toBe("rgb(10, 10, 10)");
    // de retour en haut, la page retrouve les noirs
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(html).toHaveAttribute("data-ambiance", "sombre");
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(10, 10, 10)");
  });

  test("animations apaisées quand l’appareil le demande", async ({ page }) => {
    await acceptCookies(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduce");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(page.locator("html")).not.toHaveAttribute("data-motion", "reduce");
  });

  test("prix sobres : jamais de prix barré", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique");
    await expect(page.locator(".price del, .price s")).toHaveCount(0);
  });
});
