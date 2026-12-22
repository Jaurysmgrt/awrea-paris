/**
 * Pages de la Maison : les textes officiels de la créatrice repris mot pour mot et marqués
 * data-officiel (TEASING MARQUE et TEXTE DE COLLECTION sur l'accueil, À PROPOS en entier sur La
 * Maison, phrases du teasing sur L'Atelier), un seul h1 par page, les deux nouvelles pages (la
 * commande sur demande, le guide des tailles) et le formulaire de contact de la maquette.
 */
import { expect, test, type Page } from "@playwright/test";
import { acceptCookies, outbox, waitForHydration } from "./helpers";
import accueil from "../../content/site/fr/accueil.json";
import laMaison from "../../content/site/fr/la-maison.json";
import atelier from "../../content/site/fr/atelier.json";
import surCommande from "../../content/site/fr/sur-commande.json";
import { shop } from "../../content/settings";
import { TEXTES_OFFICIELS } from "../../lib/ai/maison";
import { couperPhrases } from "../../lib/typo/phrases";

/** Texte comparable : espaces insécables et retours à la ligne ramenés à une espace simple, coupures
 * de mots posées par la justification (U+00AD, components/ui/Justification.tsx) retirées. */
const plain = (s: string) => s.replace(/\u00ad/g, "").replace(/[\s\u00a0\u202f]+/g, " ").trim();

/** Tout le texte des éléments marqués comme textes officiels de la créatrice. */
async function officialText(page: Page) {
  return plain((await page.locator("main [data-officiel]").allTextContents()).join(" "));
}

async function open(page: Page, path: string) {
  await acceptCookies(page);
  await page.goto(path);
  await expect(page.locator("h1")).toHaveCount(1);
}

test.describe("Pages de la Maison", () => {
  test("accueil : présentation et collection officielles, sélection de pièces, création sur demande", async ({ page }) => {
    await open(page, "/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(accueil.maison.texte.titre);
    const official = await officialText(page);
    const t = accueil.maison.texte;
    for (const part of [t.accroche, t.paragraphe, ...t.chute]) expect(official).toContain(plain(part));
    // moins de texte à l'écran (06/12) : le texte de la Maison montré par ses deux premières phrases
    // entières, sans « … » (07/12), la suite dans la page et dépliée sur place
    const repli = page.locator("main p.repli");
    await expect(repli).toHaveAttribute("data-replie", "");
    const [debut] = couperPhrases(t.paragraphe, 2);
    expect(plain(await repli.innerText())).toBe(plain(debut));
    expect(await repli.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBeTruthy();
    const suite = page.getByRole("button", { name: "Lire la suite" });
    await expect(suite).toHaveAttribute("aria-expanded", "false");
    await suite.click();
    await expect(page.getByRole("button", { name: "Réduire" })).toHaveAttribute("aria-expanded", "true");
    await expect(repli).not.toHaveAttribute("data-replie", "");
    await expect.poll(async () => plain(await repli.innerText())).toBe(plain(t.paragraphe));
    // texte de collection officiel, dans l'ordre
    const c = accueil.collection.texte;
    expect(official).toContain(plain(c.accroche));
    const first = official.indexOf(plain(c.paragraphes[0]));
    expect(first).toBeGreaterThan(-1);
    expect(official.indexOf(plain(c.paragraphes[1]))).toBeGreaterThan(first);
    // un lien vers la collection, les pièces, la commande sur demande
    const main = page.locator("main");
    await expect(main.locator('a[href="/collections/hypnotic-lace"]').first()).toBeVisible();
    await expect(main.locator('a[href="/sur-commande"]').first()).toBeVisible();
    await expect(main.locator(".product-card").first()).toBeVisible();
    // plus aucune mention « visuel provisoire » depuis le 19/12 (demande de la créatrice)
    await expect(main.getByText(/visuels? provisoires?/i)).toHaveCount(0);
    // depuis le 05/12, les cartes ne portent que le nom et le prix ; le délai de création est sur la fiche
    await expect(main.locator(".product-card .badge, .product-card__lead")).toHaveCount(0);
    await expect(main.locator(".product-card .price").first()).toBeVisible();
    // plus de séries, d'éditions numérotées ni de collections inventées
    await expect(main.getByText(/Lace is more|Lumière d’or|numérotée|édition limitée|pièces restantes/i)).toHaveCount(0);
  });

  // réponses de la créatrice du 01/11 : un film plein écran dès le haut, le logo et le menu posés dessus
  // en blanc, rien d'écrit sur l'image (inspiration Dior) ; plus d'aspect catalogue
  test("accueil : dès l'arrivée, le film plein écran, le logo et le menu en blanc posés dessus", async ({ page }) => {
    const logo = page.getByRole("link", { name: "Awrea Paris, page d’accueil" });
    const ivoire = "rgb(255, 255, 255)";
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 1280, height: 720 },
      { width: 390, height: 664 },
    ]) {
      await page.setViewportSize(vp);
      await open(page, "/");
      // le film part du haut de la page et remplit l'écran
      const film = (await page.locator("main [data-film]").boundingBox())!;
      expect(Math.abs(film.y)).toBeLessThan(1);
      expect(film.height).toBeGreaterThanOrEqual(vp.height - 1);
      await expect(page.locator("main [data-film] video")).toHaveAttribute("aria-label", accueil.ouverture.videoLabel);
      // rien d'écrit sur le film : ni titre ni lien
      await expect(page.locator("main [data-film]").getByRole("heading")).toHaveCount(0);
      await expect(page.locator("main [data-film]").getByRole("link")).toHaveCount(0);
      // le film se met en pause (WCAG 2.2.2)
      await expect(page.locator("main [data-film]").getByRole("button", { name: /des mains prennent les mesures/ })).toBeVisible();
      // le logo entier, en grand, en haut, et le menu, en blanc sur le film
      await expect(logo).toHaveCount(1);
      const l = (await logo.boundingBox())!;
      expect(l.y).toBeLessThan(vp.height * 0.1);
      expect(l.height).toBeGreaterThanOrEqual(80);
      await expect.poll(() => page.locator(".site-header").evaluate((el) => getComputedStyle(el).color)).toBe(ivoire);
      // l'histoire de la Maison commence sous le film
      const h1 = (await page.locator("h1").boundingBox())!;
      expect(h1.y).toBeGreaterThan(vp.height - 1);
    }
    // en quittant le film, l'en-tête devient la bande habituelle, à fond plein et texte noir
    await page.evaluate(() => window.scrollTo(0, innerHeight * 1.2));
    await expect(page.locator(".site-header")).toHaveAttribute("data-compact", "true");
    await expect.poll(() => page.locator(".site-header").evaluate((el) => getComputedStyle(el).color)).not.toBe(ivoire);
  });

  test("accueil sur téléphone : le petit logo de la bande revient une fois le grand sorti de l'écran", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await open(page, "/");
    const logo = page.getByRole("link", { name: "Awrea Paris, page d’accueil" });
    await expect(page.locator(".site-header")).toHaveAttribute("data-compact", "false");
    await page.mouse.wheel(0, 600);
    await expect(page.locator(".site-header")).toHaveAttribute("data-compact", "true");
    // le grand logo, sorti de l'écran, devient inerte ; celui de la bande reste en haut
    await expect(page.locator(".site-header__top")).toHaveAttribute("inert", "");
    await expect(page.locator(".site-header__mark")).toBeInViewport();
    // ailleurs, la bande seule, comme avant
    await page.goto("/contact");
    await expect(page.locator(".site-header")).toHaveAttribute("data-accueil", "false");
    expect((await logo.boundingBox())!.height).toBeLessThan(80);
  });

  // cahier du 05/12 : les textes ne bougent jamais ; seuls le fond (qui glisse du blanc au noir quand un
  // moment du soir passe le milieu de l'écran) et les photos (qui se posent une fois) s'animent
  test("accueil : les textes restent fixes, le fond glisse vers le noir au moment du soir, les photos se posent", async ({ page }) => {
    await open(page, "/");
    await expect(page.locator("[data-pending], [data-reveal], .reveal-img")).toHaveCount(0);
    for (const id of ["accueil-collection", "accueil-pieces", "accueil-sur-demande", "accueil-lettre"]) {
      const titre = page.locator(`#${id}`);
      await titre.scrollIntoViewIfNeeded();
      await expect(titre).toHaveCSS("opacity", "1");
      await expect(titre).toHaveCSS("transform", "none");
    }
    // le moment du soir au milieu de l'écran : toute la page passe au noir, puis revient au blanc cassé
    const html = page.locator("html");
    const soir = page.locator("main section", { has: page.locator("#accueil-collection") });
    await soir.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(html).toHaveAttribute("data-ambiance", "sombre");
    await expect.poll(() => soir.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(10, 10, 10)");
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(10, 10, 10)");
    await page.locator("#accueil-pieces").evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(html).toHaveAttribute("data-ambiance", "clair");
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(255, 255, 255)");
    // une photo vue s'est posée, entièrement visible
    const vue = page.locator('main .media[data-apparition="vue"]').first();
    await expect(vue).toHaveCount(1);
    await expect.poll(() => vue.locator("img, video").first().evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    // fondu léger (21/12) : l'image s'est posée à sa taille, et le cadre n'est jamais découpé
    await expect.poll(() => vue.locator("img, video").first().evaluate((el) => getComputedStyle(el).scale)).toBe("none");
    expect(await vue.evaluate((el) => getComputedStyle(el).clipPath)).toBe("none");
    // le pied de page en bas : chaque page finit le soir
    await page.locator("footer.site-footer").evaluate((el) => el.scrollIntoView({ block: "end" }));
    await expect(html).toHaveAttribute("data-ambiance", "sombre");
    // la sortie du film : il s'assombrit en quittant l'écran
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(() => window.scrollTo(0, Math.round(window.innerHeight / 2)));
    await expect.poll(() => page.locator("[data-film]").evaluate((el) => Number(el.style.getPropertyValue("--sortie")))).toBeGreaterThan(0);
  });

  test("accueil, animations apaisées : aucune photo n'attend, le fond change sans glisser", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "/");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduce");
    await expect(page.locator("main [data-apparition]")).toHaveCount(0);
    const soir = page.locator("main section", { has: page.locator("#accueil-collection") });
    await soir.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(page.locator("html")).toHaveAttribute("data-ambiance", "sombre");
    const duree = await page.evaluate(() => getComputedStyle(document.documentElement).transitionDuration);
    expect(duree.split(",").every((d) => parseFloat(d) < 0.05)).toBeTruthy();
  });

  test("À propos : le texte officiel mot pour mot, en trois moments, avec le portrait de la créatrice dès le premier écran", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "/la-maison");
    const official = await officialText(page);
    expect(official).toContain(plain(laMaison.apropos.titre.join(" ")));
    // le texte découpé en trois moments (22/12) reste mot pour mot le texte officiel, dans l'ordre
    const mots = (x: string) => plain(x).replace(/\s/g, "");
    expect(mots(official)).toBe(mots([TEXTES_OFFICIELS.aPropos.titre, ...TEXTES_OFFICIELS.aPropos.paragraphes].join(" ")));
    // la devise sur deux lignes, une phrase par ligne, et le visage de la créatrice sans défiler
    const lignes = await page.locator("h1 > span").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight))));
    expect(lignes).toEqual([1, 1]);
    // des tailles de lecture (22/12, « la typo est trop grosse ») : la devise au plus en titre de section,
    // l'ouverture et les titres des moments en titres de bloc
    const taille = (s: string) => page.locator(s).evaluateAll((els) => Math.max(...els.map((el) => parseFloat(getComputedStyle(el).fontSize))));
    expect(await taille("h1")).toBeLessThanOrEqual(56);
    expect(await taille("main p[data-officiel], main li h2")).toBeLessThanOrEqual(32);
    const portrait = page.locator('main img[src*="creatrice-portrait"]');
    await expect(portrait).toBeVisible();
    expect((await portrait.boundingBox())!.y).toBeLessThan(600);
    // chaque moment a sa photo, ses mots en titre et sa suite
    const moments = page.locator("main ul > li").filter({ has: page.locator("h2") });
    await expect(moments).toHaveCount(3);
    for (const m of await moments.all()) await expect(m.locator("img").first()).toBeVisible();
    // la légende sans crédit à compléter (07/12 : la mention du photographe retirée)
    await expect(page.locator("main figcaption")).toContainText(laMaison.legende);
    await expect(page.locator("main figcaption")).not.toContainText("À COMPLÉTER");
  });

  test("Le détail du savoir-faire : les trois gestes en photos, les phrases officielles, sans fait inventé", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "/atelier");
    // le titre de la page est celui du menu (22/12)
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(atelier.titre);
    const official = await officialText(page);
    for (const c of [...atelier.mains.citations, atelier.vision.citation]) expect(official).toContain(plain(c.texte));
    await expect(page.locator("main h2")).toHaveText([...atelier.gestes.map((g) => g.titre), atelier.mains.titre, atelier.vision.titre]);
    // les photos d'un même geste ont la même hauteur et restent dans la page
    for (const photos of await page.locator("main ul > li > div:first-child").all()) {
      const boites = await photos.locator("img").evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ h: Math.round(r.height), d: Math.round(r.right) })));
      expect(new Set(boites.map((b) => b.h)).size).toBe(1);
      for (const b of boites) expect(b.d).toBeLessThanOrEqual(1440);
    }
    // les bobines à côté des mains, à la même hauteur, puis les rouleaux en grand, chacun au-dessus de son titre (22/12)
    const [mains, bobines, rouleaux] = await Promise.all(
      [atelier.mains.image, atelier.mains.matiere, atelier.vision.image].map((im) => page.locator("main").getByRole("img", { name: im.alt }).boundingBox()),
    );
    expect(Math.abs(mains!.y - bobines!.y)).toBeLessThan(1);
    expect(Math.abs(mains!.height - bobines!.height)).toBeLessThan(1);
    expect(rouleaux!.width).toBeGreaterThan(mains!.width + bobines!.width);
    for (const [photo, titre] of [[bobines, atelier.mains.titre], [rouleaux, atelier.vision.titre]] as const) {
      const boite = await page.locator("main").getByRole("heading", { level: 2, name: titre }).boundingBox();
      expect(photo!.y + photo!.height).toBeLessThan(boite!.y);
    }
    await expect(page.locator("main").getByRole("link", { name: atelier.vision.cta.label })).toHaveAttribute("href", "/sur-commande");
    await expect(page.locator("main").getByText(/numéro d’édition|fait main à Paris|atelier parisien/i)).toHaveCount(0);
  });

  test("étapes de confection : le titre seul en tête, l'introduction, les cinq étapes, leurs photographies, le temps de la création et les trois espaces", async ({ page }) => {
    await open(page, "/sur-commande");
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(surCommande.titre);
    // plus de chapeau sous le titre (21/12 : « retire cette phrase Comment votre pièce est faite… »)
    await expect(page.locator(".page-head__lead")).toHaveCount(0);
    // plus de petit sur-titre au-dessus des titres (21/12 : « qu'elle fasse moins IA »)
    await expect(page.locator("main .eyebrow")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 2, name: "Le parcours d’une création singulière" })).toBeVisible();
    // la section s'ouvre au centre de la page, sur l'axe du titre (09/12 : « centre bien
    // le texte », la moitié droite restait vide) : le titre et l'introduction centrés
    for (const id of ["#etapes"]) {
      const tete = page.locator(`${id} header`).first();
      for (const el of [tete.locator("h2"), tete.locator("p.t-body")]) await expect(el).toHaveCSS("text-align", "center");
      const [boite, cadre] = await Promise.all([tete.boundingBox(), page.locator(`${id} .container`).first().boundingBox()]);
      expect(Math.abs(boite!.x + boite!.width / 2 - (cadre!.x + cadre!.width / 2)), `${id} au centre`).toBeLessThan(2);
      // l'introduction sur toute la largeur de la page (21/12 : « le texte en haut ne fait pas toute la
      // page ») : toute la largeur intérieure du cadre, ses marges mises à part
      const interieur = await page.locator(`${id} .container`).first().evaluate((el) => {
        const cs = getComputedStyle(el);
        return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      });
      expect(boite!.width, `${id} sur toute la largeur`).toBeGreaterThanOrEqual(interieur - 1);
    }
    // une introduction humaine en tête de section (cahier du 23/11), sous l'ancre des fiches
    const section = page.locator("#etapes");
    await expect(section.getByText(surCommande.parcours.intro)).toBeVisible();
    // les cinq étapes (brief du 09/11, cahier du 23/11), en frise chronologique (21/12) : chacune avec
    // sa photographie de l'atelier, son nom en petit titre et son texte mot pour mot ; plus de grand
    // numéro ni, depuis le 21/12, de grande phrase (« trop chargé », version 2 retenue)
    const etapes = page.locator("#frise-etapes > li");
    await expect(etapes).toHaveCount(5);
    await expect(etapes.locator("h3")).toHaveText(surCommande.etapes.frise.map((e) => e.nom));
    for (const [i, e] of surCommande.etapes.frise.entries()) {
      await expect(etapes.nth(i).locator("h3")).toHaveCount(1);
      await expect(etapes.nth(i).locator("[data-officiel] > h3")).toHaveText(e.nom);
      await expect(etapes.nth(i).getByText(e.titre, { exact: true })).toHaveCount(0);
      await expect(etapes.nth(i).locator("[data-officiel] p.t-body")).toHaveText(e.texte);
      await expect(etapes.nth(i)).not.toContainText(e.numero);
      await expect(etapes.nth(i).locator("img")).toHaveCount(1);
      await expect(etapes.nth(i).locator("img")).toHaveAttribute("alt", e.image.alt);
    }
    // sur ordinateur, les cinq étapes côte à côte, dans l'ordre (21/12 : « refait une frise
    // chronologique ») : les photos en une rangée, à la même hauteur, puis la ligne et un point par
    // étape, et les noms et les textes chacun sur la même ligne que ceux des autres
    const boites = async (sel: string) => etapes.locator(sel).evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), h: Math.round(r.height) }; }));
    for (const sel of ["img", "h3", "p.t-body"]) {
      const b = await boites(sel);
      expect(b).toHaveLength(5);
      expect(new Set(b.map((r) => r.y)).size, `${sel} sur une même ligne`).toBe(1);
      expect(b.map((r) => r.x), `${sel} dans l'ordre`).toEqual([...b.map((r) => r.x)].sort((a, c) => a - c));
    }
    const [photos, titres] = await Promise.all([boites("img"), boites("h3")]);
    expect(new Set(photos.map((r) => r.h)).size, "photos à la même hauteur").toBe(1);
    expect(titres[0].y).toBeGreaterThan(photos[0].y + photos[0].h);
    await expect(etapes.locator('[aria-hidden="true"]').first()).toBeAttached();
    // des photographies pour que la page ne fasse pas « trop texte » (07/12), et plus d'icônes : l'un
    // ou l'autre, pas les deux
    await expect(section.locator("svg")).toHaveCount(0);
    // la page se termine sur les pièces (visite du 07/12)
    await expect(page.locator("main").getByRole("link", { name: surCommande.fin.label })).toHaveAttribute("href", surCommande.fin.href);
    // les durées (14/12 : « Le temps de la création » faisait doublon avec la frise) : plus de section
    // à part ; juste sous la frise chronologique, côte à côte (21/12), jamais dans un texte officiel
    await expect(page.locator("#delais")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 2, name: "Le temps de la création" })).toHaveCount(0);
    await expect(page.locator("[data-officiel] [data-duree]")).toHaveCount(0);
    await expect(page.locator("#frise-etapes [data-duree]")).toHaveCount(0);
    const blocs = section.locator("[data-duree]");
    await expect(blocs).toHaveCount(2);
    const [b1, b2, fin] = await Promise.all([blocs.nth(0).boundingBox(), blocs.nth(1).boundingBox(), page.locator("#frise-etapes").boundingBox()]);
    expect(b1!.y).toBeGreaterThan(fin!.y + fin!.height - 1);
    expect(Math.abs(b1!.y - b2!.y), "côte à côte").toBeLessThan(2);
    // 1. la confection : deux familles, leur délai lu dans le catalogue, jamais pris pour le total
    const confection = section.locator('[data-duree="confection"]');
    await expect(confection.locator("h3")).toHaveText(surCommande.delais.confection.titre);
    await expect(confection.getByText(/pas le délai total/)).toBeVisible();
    const delais = confection.locator("dl dd");
    await expect(delais).toHaveCount(2);
    for (const dd of await delais.all()) await expect(dd).toHaveText(/\d+(\s| )(à(\s| )\d+(\s| ))?semaines?/);
    await expect(confection.locator("dt")).toHaveText(Object.values(surCommande.delais.groupes));
    // 2. l'expédition : ce qui est sûr, sans durée inventée, puis chaque mode des CGV et son délai,
    // lus dans les réglages de la boutique, et l'enveloppe des conditions générales de vente
    const expedition = section.locator('[data-duree="expedition"]');
    // une seule note sous la livraison depuis le 21/12 (version 2) : l'enveloppe des CGV
    await expect(expedition.locator("p.t-note")).toHaveCount(1);
    await expect(expedition.locator("h3")).toHaveText(surCommande.delais.livraison.titre);
    const modes = expedition.locator("[data-livraison] > div");
    const rates = shop.shippingRates.filter((r) => r.zone === "FR" && !r.pickup);
    await expect(modes).toHaveCount(rates.length);
    for (const [i, r] of rates.entries()) {
      await expect(modes.nth(i).locator("dt")).toHaveText(surCommande.delais.livraison.modes[r.id as keyof typeof surCommande.delais.livraison.modes]);
      await expect(modes.nth(i).locator("dd")).toHaveText(r.delay.replace(/ après expédition$/, ""));
    }
    await expect(expedition.locator(`a[href="${surCommande.delais.fin.lien.href}"]`)).toHaveText(surCommande.delais.fin.lien.label);
    // en tableau (21/12 : « structure le texte avec pourquoi pas un tableau », version A) : un trait
    // fin entre les lignes, et des deux côtés les titres, puis les notes, à la même hauteur
    await expect(confection.locator("dl > div").first()).toHaveCSS("border-top-style", "solid");
    await expect(confection.locator("dl")).toHaveCSS("border-bottom-style", "solid");
    const hauteur = (sel: string) => section.locator(`[data-duree] ${sel}`).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    for (const sel of ["h3", "p.t-note"]) {
      const [g, d] = await hauteur(sel);
      expect(Math.abs(g - d), `${sel} à la même hauteur des deux côtés`).toBeLessThan(2);
    }
    // l'engagement, le suivi et le conseil, sous leur titre, côte à côte sur le blanc (21/12) : leurs
    // destinations de toujours, ni numéro ni flèche
    await expect(page.getByRole("heading", { level: 2, name: surCommande.espaces.titre })).toBeVisible();
    for (const e of surCommande.espaces.liste) {
      await expect(page.locator(`main a[href="${e.lien.href}"]`, { hasText: e.lien.label })).toBeVisible();
      await expect(page.locator("main li", { hasText: e.titre })).not.toContainText(e.numero);
    }
    await expect(page.locator("main section").last().locator("svg")).toHaveCount(0);
  });

  test("guide des tailles : le tableau des réglages et le chemin vers « Trouver ma taille »", async ({ page }) => {
    await open(page, "/guide-des-tailles");
    const rows = page.locator("main table tbody tr");
    await expect(rows).toHaveCount(shop.sizeGuide.rows.length);
    for (const [i, r] of shop.sizeGuide.rows.entries()) await expect(rows.nth(i).locator("th")).toHaveText(r[0]);
    await expect(page.locator("main").getByText(/à confirmer par la Maison/i)).toHaveCount(shop.sizeGuide.confirme ? 0 : 1);
    await expect(page.locator("main").getByRole("link", { name: /Trouver ma taille/ })).toBeVisible();
    // sur téléphone, le tableau s'empile : rien n'est coupé à droite (visite du 07/12)
    await page.setViewportSize({ width: 360, height: 740 });
    const zone = page.locator("main .table-scroll");
    await expect.poll(() => zone.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(rows.first().locator("td").nth(1)).toBeVisible();
  });

  test("contact : la maquette, les champs obligatoires, l'envoi et l'accusé de réception", async ({ page, request }) => {
    // l'API refuse un message sans prénom (validation Zod)
    expect((await request.post("/api/contact", { data: { kind: "contact", email: "sans.prenom@exemple.fr" } })).status()).toBe(400);

    await open(page, "/contact");
    await waitForHydration(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Contact");
    await expect(page.locator('main img[src*="contact-etiquettes"]')).toBeVisible();
    const form = page.locator("main form");
    // étiquettes de la maquette (l'astérisque des champs obligatoires est masqué aux lecteurs d'écran,
    // qui annoncent l'attribut required)
    const champ = (label: string) => form.getByLabel(new RegExp(`^${label}`));
    for (const label of ["Prénom", "Nom", "E-mail", "Adresse", "Téléphone", "Informations complémentaires"]) await expect(champ(label)).toBeVisible();
    await expect(champ("Prénom")).toHaveAttribute("required", "");
    await expect(champ("E-mail")).toHaveAttribute("required", "");

    // envoi à vide : le manque est dit par écrit et le curseur revient au prénom
    const submit = form.getByRole("button", { name: "Envoyer mon message" });
    await submit.click();
    await expect(form.getByText("Indiquez votre prénom.")).toBeVisible();
    await expect(champ("Prénom")).toBeFocused();
    await expect(champ("Prénom")).toHaveAttribute("aria-invalid", "true");

    const email = `contact.${Date.now().toString(36)}@exemple.fr`;
    await champ("Prénom").fill("Camille");
    await champ("Nom").fill("Essai");
    await champ("E-mail").fill(email);
    await champ("Téléphone").fill("06 00 00 00 00");
    await champ("Informations complémentaires").fill("Une question sur la taille de la robe Odessa.");
    await submit.click();
    await expect(page.locator("main").getByRole("status")).toContainText("Merci Camille");
    await expect.poll(() => outbox().some((m) => m.to === email), { timeout: 15_000 }).toBeTruthy();

    // les coordonnées réelles de la Maison, à côté du formulaire
    await expect(page.locator('main a[href="mailto:awrea.contact@gmail.com"]')).toBeVisible();
    // une seule icône, l'enveloppe de l'e-mail (cahier du 23/11 : jamais une icône par ligne)
    await expect(page.locator('main a[href="mailto:awrea.contact@gmail.com"] svg[aria-hidden="true"]')).toHaveCount(1);
    await expect(page.locator('main a[href^="tel:"] svg')).toHaveCount(0);
    await expect(page.locator('main a[href="tel:+33699557443"]')).toBeVisible();
  });
});

test.describe("les cinq étapes de confection", () => {
  for (const largeur of [1280, 1440]) {
    test(`ordinateur (${largeur} px) : la frise de gauche à droite, chaque photo au-dessus de son étape, le texte au bord de son titre`, async ({ page, isMobile }) => {
      test.skip(isMobile, "mise en page de l'ordinateur");
      await page.setViewportSize({ width: largeur, height: 900 });
      await open(page, "/sur-commande");
      const etapes = page.locator("#frise-etapes > li");
      await etapes.first().scrollIntoViewIfNeeded();
      // les cinq étapes côte à côte, dans l'ordre, à la même hauteur (frise chronologique du 21/12)
      const boites = await etapes.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
      for (let i = 1; i < boites.length; i++) {
        expect(Math.abs(boites[i].top - boites[0].top)).toBeLessThan(2);
        expect(boites[i].left).toBeGreaterThanOrEqual(boites[i - 1].right - 1);
      }
      for (let i = 0; i < boites.length; i++) {
        const etape = etapes.nth(i);
        // le cadre de la photo, que le léger recul de l'image à son apparition ne déplace pas
        const photo = (await etape.locator(".media").first().boundingBox())!;
        const titre = (await etape.locator("h3").boundingBox())!;
        const texte = (await etape.locator("p.t-body").boundingBox())!;
        // toujours la photo au-dessus, jamais d'alternance gauche, droite
        expect(titre.y).toBeGreaterThanOrEqual(photo.y + photo.height);
        expect(Math.abs(photo.x - titre.x)).toBeLessThanOrEqual(2);
        // la phrase puis le texte, au même bord que le titre
        expect(Math.abs(texte.x - titre.x)).toBeLessThanOrEqual(2);
        expect(texte.y).toBeGreaterThanOrEqual(titre.y + titre.height - 1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur);
    });
  }

  test("téléphone : les étapes l'une sous l'autre, la photo puis le texte, sans déborder", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "/sur-commande");
    const etapes = page.locator("#frise-etapes > li");
    const boites = await etapes.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    for (let i = 1; i < boites.length; i++) expect(boites[i].top).toBeGreaterThanOrEqual(boites[i - 1].bottom);
    for (let i = 0; i < boites.length; i++) {
      // le cadre de la photo, et non l'image : à son apparition, l'image recule légèrement dans son
      // cadre (styles/signature.css), une mesure prise pendant ce recul la décalait de 2 px
      const photo = (await etapes.nth(i).locator(".media").first().boundingBox())!;
      // le nom au-dessus de la photo, le texte dessous, tous au même bord
      const nom = (await etapes.nth(i).locator("h3").boundingBox())!;
      const texte = (await etapes.nth(i).locator("p.t-body").boundingBox())!;
      expect(photo.y).toBeGreaterThanOrEqual(nom.y + nom.height - 1);
      expect(texte.y).toBeGreaterThanOrEqual(photo.y + photo.height);
      expect(Math.abs(texte.x - photo.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(nom.x - photo.x)).toBeLessThanOrEqual(2);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test("animations apaisées : tout est visible d'emblée", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "/sur-commande");
    await expect(page.locator("#frise-etapes")).not.toHaveAttribute("data-anime", /.*/);
    await expect(page.locator("#frise-etapes > li").last()).toHaveCSS("opacity", "1");
  });

  test("version anglaise : l'introduction de la créatrice, les délais de livraison en anglais", async ({ browser }) => {
    // le site suit la langue de l'appareil : un appareil réglé en anglais
    const ctx = await browser.newContext({ locale: "en-GB" });
    const page = await ctx.newPage();
    await open(page, "/en/sur-commande");
    await expect(page.locator("#etapes").getByText(/^Each Awrea piece is made to order\./)).toBeVisible();
    await expect(page.locator("#etapes [data-livraison]")).toContainText(/working days/);
    await expect(page.locator("#etapes [data-livraison]")).not.toContainText(/jours ouvrés/);
    await expect(page.locator("#etapes [data-duree]").getByText(/not the whole wait/)).toBeVisible();
    await ctx.close();
  });
});

test.describe("l'engagement, le suivi et le conseil", () => {
  test("ordinateur : trois colonnes côte à côte sur le blanc, sans filet, sans carte ni point de carrousel", async ({ page, isMobile }) => {
    test.skip(isMobile, "mise en page de l'ordinateur");
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "/sur-commande");
    const espaces = page.getByRole("list", { name: surCommande.espaces.titre }).locator(":scope > li");
    await expect(espaces).toHaveCount(3);
    const boites = await espaces.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    for (let i = 1; i < 3; i++) {
      expect(Math.abs(boites[i].top - boites[0].top)).toBeLessThan(2);
      expect(boites[i].left).toBeGreaterThanOrEqual(boites[i - 1].right - 1);
    }
    // plus de traits (14/12) ni de cartes grises (21/12)
    for (let i = 0; i < 3; i++) {
      await expect(espaces.nth(i)).toHaveCSS("border-left-width", "0px");
      await expect(espaces.nth(i)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    }
    await expect(page.getByRole("button", { name: /Aller à l’espace/ })).toHaveCount(0);
  });

  test("téléphone : l'un sous l'autre, sans carrousel ni débordement de la page", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "/sur-commande");
    const espaces = page.getByRole("list", { name: surCommande.espaces.titre }).locator(":scope > li");
    await expect(espaces).toHaveCount(3);
    const boites = await espaces.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    for (let i = 1; i < 3; i++) {
      expect(boites[i].top).toBeGreaterThanOrEqual(boites[i - 1].bottom - 1);
      expect(Math.abs(boites[i].left - boites[0].left)).toBeLessThan(2);
    }
    await expect(page.getByRole("button", { name: /Aller à l’espace/ })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
