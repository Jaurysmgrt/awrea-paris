/**
 * Petits défauts d'affichage relevés dans le parcours d'achat (22/12) : ce qui passait l'un sur
 * l'autre, sortait de l'écran ou se coupait mal, du premier filtre à la confirmation.
 */
import { expect, test, type Page } from "@playwright/test";
import { acceptCookies, waitForHydration } from "./helpers";

const boite = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;

test.describe("Affichage du parcours", () => {
  test("téléphone : « Filtrer » amène le panneau à l’écran", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await acceptCookies(page);
    await page.goto("/collections/hypnotic-lace");
    await waitForHydration(page);
    await page.locator("main").getByRole("button", { name: "Filtrer", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Filtrer par" })).toBeInViewport();
    await expect(page.locator("main fieldset label", { hasText: "Robes" }).first()).toBeInViewport();
  });

  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    test(`confirmation à ${width} px : l’enveloppe reste sous l’en-tête, la lettre tient dans sa page`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await acceptCookies(page);
      await page.goto("/commande/confirmation");
      const bande = await boite(page, ".site-header__band");
      for (const sel of [".envelope__rabat", ".envelope__letter"]) expect((await boite(page, sel)).y).toBeGreaterThan(bande.y + bande.height);
      const [lettre, premier, dernier] = [await boite(page, ".envelope__letter"), await boite(page, ".envelope__greeting"), await boite(page, ".envelope__sign")];
      expect(premier.y - lettre.y).toBeGreaterThanOrEqual(8);
      expect(lettre.y + lettre.height - dernier.y - dernier.height).toBeGreaterThanOrEqual(8);
    });
  }

  test("confirmation : la carte finit posée devant l’enveloppe, tout de suite en animations apaisées", async ({ page }) => {
    await acceptCookies(page);
    // au premier plan : ce que l'on touche au milieu de la carte est la carte, pas la dentelle
    const devant = () => page.evaluate(() => {
      const r = document.querySelector(".envelope__letter")!.getBoundingClientRect();
      return Boolean(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(".envelope__letter"));
    });
    const enCours = () => page.evaluate(() => document.querySelector(".envelope")!.getAnimations({ subtree: true }).filter((x) => x.playState === "running").length);
    await page.goto("/commande/confirmation");
    await expect.poll(enCours, { timeout: 10_000 }).toBe(0);
    expect(await devant()).toBe(true);
    await expect(page.locator(".envelope__greeting")).toHaveCSS("opacity", "1");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    expect(await enCours()).toBe(0);
    expect(await devant()).toBe(true);
  });

  test("grand écran : le fond du pied de page continue jusqu’en bas, sans bande blanche", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 2560 });
    await acceptCookies(page);
    await page.goto("/liste-envies");
    const texte = page.getByText("Votre liste d’envies est vide.", { exact: false });
    await expect(texte).toBeVisible();
    await expect(texte).toHaveCSS("text-align", "center");
    const pied = await boite(page, ".site-footer");
    expect(pied.y + pied.height).toBeLessThan(2500);
    const bas = (await page.screenshot({ clip: { x: 40, y: 2540, width: 8, height: 8 } })).toString("base64");
    const point = await page.evaluate(async (b64) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
      const toile = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      toile.drawImage(image, 0, 0);
      return [...toile.getImageData(2, 2, 1, 1).data.slice(0, 3)];
    }, bas);
    expect(point).toEqual([10, 10, 10]);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(2560);
  });

  test("page introuvable : rien ne défile dans le vide", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 2560 });
    await acceptCookies(page);
    await page.goto("/page-inconnue");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const reste = await page.evaluate(() => document.documentElement.scrollHeight - document.querySelector(".site-footer")!.getBoundingClientRect().bottom - scrollY);
    expect(Math.abs(reste)).toBeLessThanOrEqual(1);
  });

  test("collections : le bouton tient sur une ligne dès 1024 px", async ({ page }) => {
    await acceptCookies(page);
    for (const width of [1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/collections");
      expect((await boite(page, ".collection-row__text .btn")).height).toBeLessThanOrEqual(50);
    }
  });

  test("pied de page : ni lien ni logo de paiement renvoyé à la ligne, de 360 à 1024 px", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/contact");
    for (const width of [360, 390, 820, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      const { liens, logos, large } = await page.evaluate(() => ({
        liens: [...document.querySelectorAll(".site-footer__link")].filter((e) => {
          const plage = document.createRange();
          plage.selectNodeContents(e);
          return new Set([...plage.getClientRects()].map((r) => Math.round(r.top / 8))).size > 1;
        }).length,
        logos: new Set([...document.querySelectorAll(".site-footer__moyens li")].map((e) => Math.round((e.getBoundingClientRect().top + e.getBoundingClientRect().bottom) / 16))).size,
        large: document.documentElement.scrollWidth > innerWidth,
      }));
      expect({ width, liens, logos, large }).toEqual({ width, liens: 0, logos: 1, large: false });
    }
  });

  test("FAQ : la bulle « Une question ? » ne couvre ni les questions, ni le pied de page (23/12)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 789 });
    await acceptCookies(page);
    await page.goto("/faq");
    await waitForHydration(page);
    const bulle = page.locator(".assistant-launcher");
    await expect(bulle).toBeHidden();
    await page.getByRole("link", { name: "Écrire à la Maison" }).scrollIntoViewIfNeeded();
    // le long du pied de page : effacée au passage des liens, puis revenue tout en bas sans rien toucher
    const touches = new Set<string>();
    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(500);
      for (const t of await page.evaluate(() => {
        const b = document.querySelector<HTMLElement>(".assistant-launcher")!;
        if (getComputedStyle(b).visibility === "hidden") return [];
        const r = b.getBoundingClientRect();
        return [...document.querySelectorAll(".site-footer :is(a, h2, h3, p, li, svg, img)")]
          .filter((e) => {
            const q = e.getBoundingClientRect();
            return q.width > 0 && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top;
          })
          .map((e) => `${e.tagName} ${e.textContent?.trim().slice(0, 30)}`);
      }))
        touches.add(t);
    }
    expect([...touches], "texte du pied de page sous la bulle").toEqual([]);
  });

  test("la lettre : après l'inscription, le remerciement est au milieu, comme le titre (23/12)", async ({ page }) => {
    await acceptCookies(page);
    for (const chemin of ["/contact", "/faq"]) {
      await page.goto(chemin);
      await waitForHydration(page);
      const f = page.locator("form.newsletter").first();
      await f.locator("input[type=email]").fill(`milieu.${Date.now().toString(36)}@exemple.fr`);
      await f.locator("input[type=checkbox]").first().check();
      await f.locator("button[type=submit]").click();
      const ecart = await page.locator(".newsletter__merci p").first().evaluate((p) => {
        const r = document.createRange();
        r.selectNodeContents(p);
        const b = r.getBoundingClientRect();
        return Math.abs((b.left + b.right) / 2 - document.documentElement.clientWidth / 2);
      });
      expect(ecart, chemin).toBeLessThan(4);
    }
  });

  test("rétractation : un champ oublié est dit sous le champ, dans les mots du site", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/retractation");
    await waitForHydration(page);
    const form = page.locator("form.withdrawal");
    await form.getByRole("button", { name: "Se rétracter du contrat ici" }).click();
    await expect(form.locator(".field__error")).toHaveCount(3);
    await expect(form.getByLabel("Nom et prénom")).toBeFocused();
    await form.getByLabel("Nom et prénom").fill("Alma Test");
    await expect(form.locator(".field__error")).toHaveCount(2);
    await form.getByLabel(/^E-mail/).fill("alma@exemple.fr");
    await form.getByLabel("Numéro de commande").fill("AW-1031");
    await form.getByRole("button", { name: "Se rétracter du contrat ici" }).click();
    await expect(page.getByRole("button", { name: "Confirmer la rétractation" })).toBeVisible();
  });
});
