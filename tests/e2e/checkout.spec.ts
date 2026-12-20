import { expect, test } from "@playwright/test";
import { acceptCookies, outbox, waitForHydration } from "./helpers";

test.describe("Parcours d’achat complet (mode test)", () => {
  test("fiche produit → panier → code → emballage → commande → enveloppe", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique/body-aura");
    await expect(page.getByRole("heading", { level: 1, name: "Le body Aura" })).toBeVisible();
    await expect(page.getByText("70 €").first()).toBeVisible();
    // pièce créée sur demande : délai de confection annoncé une seule fois, dans le bloc « Créée pour
    // vous » sous le bouton (cahier du 23/11) ; le certificat au numéro de création dans la rubrique
    // « Fabrication » (fiche allégée, retour du 01/11)
    await expect(page.locator("[data-delai]")).toHaveText(/^Délai de confection\s:\s\d+\s+(à\s+\d+\s+)?semaines?, avant l’expédition\.$/);
    await page.locator("summary", { hasText: "Fabrication" }).click();
    await expect(page.getByText("un numéro de création unique, donné à votre commande")).toBeVisible();

    // taille obligatoire
    // les boutons principaux de la fiche (la barre d'achat du téléphone en reprend les libellés)
    const actions = page.locator(".product-form__actions");
    await actions.getByRole("button", { name: "Ajouter au panier" }).click();
    await expect(page.getByText("Merci de choisir une taille.")).toBeVisible();

    // toutes les tailles se commandent : aucune n'est épuisée
    await page.locator(".product-form .chip").first().click();
    await expect(page.locator(".product-form__status")).toContainText("confectionnée pour vous");
    await actions.getByRole("button", { name: "Ajouter au panier" }).click();

    const drawer = page.locator("dialog.drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer.locator(".cart-line__title", { hasText: "Le body Aura" })).toBeVisible();
    await expect(drawer.locator(".cart-line__lead").first()).toContainText(/Créée pour vous en \d/);
    await expect(drawer.getByText(/Chaque pièce est créée sur demande/)).toBeVisible();
    // plus de mention « visuel provisoire » dans le panier depuis le 19/12
    await expect(drawer.getByText(/visuel provisoire/i)).toHaveCount(0);

    // emballage cadeau + message
    await drawer.getByText(/Emballage cadeau avec un mot/).click();
    await drawer.getByLabel("Votre message").fill("Pour toi, avec amour.");
    await drawer.getByLabel("Votre message").blur();

    // code avantage
    await drawer.getByText("Code avantage ou carte cadeau").click();
    await drawer.getByLabel("Code avantage").fill("BIENVENUE");
    await drawer.getByRole("button", { name: "Appliquer" }).first().click();
    await expect(drawer.getByText("Bienvenue, 10 %")).toBeVisible();

    await drawer.getByRole("link", { name: "Commander" }).click();
    await expect(page).toHaveURL(/\/commande$/);
    await expect(page.getByRole("heading", { level: 1, name: "Commande" })).toBeVisible();
    await expect(page.getByText(/expédiée dès que la dernière pièce est prête/).first()).toBeVisible();

    await page.getByLabel("E-mail", { exact: true }).fill("test.e2e@exemple.fr");
    await page.getByLabel("Prénom").fill("Alma");
    await page.getByLabel("Nom", { exact: true }).fill("Test");
    await page.getByLabel("Adresse", { exact: true }).fill("12 rue de la Dentelle");
    await page.getByLabel("Code postal").fill("75011");
    await page.getByLabel("Ville").fill("Paris");

    // carte refusée d'abord
    await page.getByLabel("Numéro de carte").fill("4000 0000 0000 0002");
    await page.getByRole("checkbox", { name: /j’accepte les conditions générales de vente/i }).check();
    await page.getByRole("button", { name: /^Payer/ }).click();
    await expect(page.locator(".checkout-form .field__error")).toContainText("refusé");

    await page.getByLabel("Numéro de carte").fill("4242 4242 4242 4242");
    await page.getByRole("button", { name: /^Payer/ }).click();

    await expect(page).toHaveURL(/\/commande\/confirmation/);
    await expect(page.getByRole("heading", { level: 1, name: /Merci, Alma/ })).toBeVisible();
    await expect(page.getByText(/Commande AW-\d+ est confirmée|Votre commande AW-\d+ est confirmée/)).toBeVisible();
    await expect(page.locator(".envelope")).toHaveAttribute("data-state", "open", { timeout: 8000 });

    // le panier de l'en-tête suit la commande, sans recharger la page (« Panier (1) » restait
    // affiché sur la confirmation, visite de la cliente mystère du 08/12)
    await expect(page.getByRole("button", { name: /Panier\s*: 0 pièce/ })).toBeVisible();
    // un retour arrière ne ramène pas le récapitulatif de la commande payée
    await page.goBack();
    await expect(page).toHaveURL(/\/commande$/);
    await expect(page.locator("main").getByText("Votre panier est vide.")).toBeVisible();

    // le panier est vidé
    await page.goto("/");
    await expect(page.getByRole("button", { name: /Panier\s*: 0 pièce/ })).toBeVisible();
  });

  test("commande à vide : les messages de la Maison sous les champs, puis la quantité sur la confirmation", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique/robe-odessa");
    await waitForHydration(page);
    await page.locator(".product-form .chip").first().click();
    await page.locator(".product-form__actions").getByRole("button", { name: "Ajouter au panier" }).click();
    const drawer = page.locator("dialog.drawer");
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: "Ajouter une pièce" }).click();
    await expect(drawer.locator(".drawer__total dd")).toHaveText(/^200\s€$/);
    // la livraison n'est pas encore comptée : le total du tiroir le dit
    await expect(drawer.locator(".drawer__total dt")).toHaveText("Total hors livraison");
    await drawer.getByRole("link", { name: "Commander" }).click();
    await expect(page).toHaveURL(/\/commande$/);
    await waitForHydration(page);
    // rien de flottant pendant le paiement ; les moyens de paiement ne s'offrent qu'une fois
    await expect(page.locator(".assistant-launcher")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Apple Pay" })).toHaveCount(0);
    await expect(page.locator("form.checkout-form")).toHaveAttribute("novalidate", "");

    // « Payer » à vide : un message sous chaque champ oublié, le curseur au premier, libellé visible
    await page.getByRole("button", { name: /^Payer/ }).click();
    const email = page.getByLabel("E-mail", { exact: true });
    await expect(email).toBeFocused();
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("Indiquez une adresse e-mail complète, par exemple prenom@exemple.fr.")).toBeVisible();
    for (const m of ["Indiquez votre prénom.", "Indiquez votre nom.", "Indiquez l’adresse de livraison.", "Indiquez le code postal.", "Indiquez la ville.", "Cochez cette case pour accepter les conditions générales de vente."]) {
      await expect(page.getByText(m)).toBeVisible();
    }
    await expect
      .poll(() => page.evaluate(() => document.querySelector("label[for='co-email']")!.getBoundingClientRect().top - document.querySelector(".site-header__band")!.getBoundingClientRect().bottom))
      .toBeGreaterThanOrEqual(0);
    await expect(page.locator("#co-zip")).toHaveAttribute("inputmode", "numeric");
    await expect(page.locator("#co-exp")).toHaveAttribute("inputmode", "numeric");

    await email.fill("quantite.e2e@exemple.fr");
    await expect(page.getByText("Indiquez une adresse e-mail complète, par exemple prenom@exemple.fr.")).toHaveCount(0);
    await page.getByLabel("Prénom").fill("Alma");
    await page.getByLabel("Nom", { exact: true }).fill("Test");
    await page.getByLabel("Adresse", { exact: true }).fill("12 rue de la Dentelle");
    await page.getByLabel("Code postal").fill("75011");
    await page.getByLabel("Ville").fill("Paris");
    await page.getByRole("checkbox", { name: /j’accepte les conditions générales de vente/i }).check();
    await page.getByRole("button", { name: /^Payer/ }).click();

    // la confirmation se lit comme la facture : taille, quantité, prix de la ligne, puis le total
    await expect(page).toHaveURL(/\/commande\/confirmation/);
    const ligne = page.locator(".confirmation__line").first();
    await expect(ligne).toContainText("La robe Odessa");
    await expect(ligne.locator(".t-label")).toHaveText("Taille XS · Qté 2");
    await expect(ligne.locator(".price")).toHaveText(/^200\s€$/);
    await expect(page.locator(".confirmation .totals__total dd")).toHaveText(/^209\s€$/);
    await expect(page.locator(".assistant-launcher")).toHaveCount(0);
  });

  test("confirmation, suivi et e-mail : chaque montant y est, le total se retrouve (emballage, code, carte cadeau)", async ({ page }) => {
    // visite de la cliente mystère du 08/12 : l'emballage et la carte cadeau manquaient sur la
    // confirmation, la remise et la livraison sur le suivi, la carte cadeau dans l'e-mail
    await acceptCookies(page);
    const products = (await (await page.request.get("/api/products?handles=robe-odessa")).json()).products as { variants: { id: string }[] }[];
    expect((await page.request.post("/api/cart", { data: { type: "clear" } })).ok()).toBeTruthy();
    for (const action of [
      { type: "add", variantId: products[0].variants[0].id },
      { type: "gift", wrap: true, message: "" },
      { type: "discount", code: "ATELIER" },
      { type: "giftCard", code: "CADEAU-AWREA-100" },
    ]) {
      const r = await page.request.post("/api/cart", { data: action });
      expect(r.ok(), await r.text()).toBeTruthy();
    }
    const email = `montants.${Date.now().toString(36)}@exemple.fr`;
    const res = await page.request.post("/api/checkout", {
      data: { email, firstName: "Margaux", lastName: "Essai", address1: "12 rue de la Paix", zip: "75002", city: "Paris", country: "FR", shippingRateId: "fr-colissimo", paymentMethod: "card", testOutcome: "accepted", acceptTerms: true },
    });
    expect(res.ok(), await res.text()).toBeTruthy();
    const { number, token, access } = (await res.json()) as { number: string; token: string; access: string };

    /** Montants d'une page : pièces, puis chaque ligne des totaux (« − » retranche, « Offerte » vaut zéro). */
    const euros = (s: string) => (/Offerte/.test(s) ? 0 : Math.round(Number(s.replace(/[^\d,]/g, "").replace(",", ".")) * 100) * (/−/.test(s) ? -1 : 1));
    async function verifier(scope: import("@playwright/test").Locator) {
      const lignes = await scope.locator(".confirmation__line .price").allInnerTexts();
      const totaux = scope.locator(".totals > div:not(.totals__total)");
      const libelles = await totaux.locator("dt").allInnerTexts();
      const montants = await totaux.locator("dd").allInnerTexts();
      expect(libelles).toEqual(["Atelier, 30 €", "Emballage cadeau", "Carte cadeau", expect.stringMatching(/^Livraison · /)]);
      const total = euros(await scope.locator(".totals__total dd").innerText());
      expect([...lignes, ...montants].map(euros).reduce((a, b) => a + b, 0)).toBe(total);
    }
    await page.goto(`/commande/confirmation?n=${encodeURIComponent(number)}&t=${encodeURIComponent(token)}`);
    await verifier(page.locator(".confirmation"));
    await page.goto(`/suivi/${encodeURIComponent(number)}?t=${encodeURIComponent(access)}`);
    await verifier(page.getByRole("region", { name: "Pièces" }));
    // l'e-mail de la commande : la carte cadeau, comme l'emballage et la remise
    await expect.poll(() => outbox().find((m) => m.to === email)?.text ?? "").toMatch(/Carte cadeau/);
    const mail = outbox().find((m) => m.to === email)!.text;
    for (const libelle of ["Atelier, 30 €", "Emballage cadeau", "Carte cadeau"]) expect(mail).toContain(libelle);
  });

  test("pièce créée sur demande : toutes les tailles, délai annoncé, jamais épuisée", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/boutique/robe-aria");
    await expect(page.getByRole("heading", { level: 1, name: "La robe Aria" })).toBeVisible();
    await expect(page.getByText("204 €").first()).toBeVisible();
    const chips = page.locator(".product-form .chip");
    expect(await chips.count()).toBeGreaterThan(1);
    await expect(page.locator(".product-form .chip input:disabled")).toHaveCount(0);
    await expect(page.locator("[data-delai]")).toContainText(/délai de confection/i);
    await expect(page.getByRole("heading", { level: 2, name: "Créée pour vous" })).toBeVisible();
    await expect(page.locator("main").getByText(/épuisée|dernière pièce|liste d’attente|Précommander|N° \d+ \/ \d+/)).toHaveCount(0);
    // fabrication sur demande par des artisans français : plus d'atelier parisien « fait main »
    await expect(page.locator("main").getByText(/fait main à Paris/i)).toHaveCount(0);
    // la prise de rendez-vous est fermée (14/12) : le conseil passe par un mot à la créatrice
    await expect(page.locator("main a[href^='/rendez-vous']")).toHaveCount(0);

    // la collection Hypnotic Lace : ses sept pièces (l'agent Catalogue peut en ajouter d'autres
    // pendant les essais), des cartes épurées : ni pastille ni délai, ni mention « visuels provisoires » (19/12)
    await page.goto("/collections/hypnotic-lace");
    for (const handle of ["body-aura", "robe-odessa", "robe-aria", "robe-sienna", "body-gaia", "top-evina", "top-kira"]) {
      await expect(page.locator(`.product-card a[href="/boutique/${handle}"]`).first()).toBeVisible();
    }
    await expect(page.locator(".product-card .badge")).toHaveCount(0);
    await expect(page.locator("main").getByText(/visuels? provisoires?/i)).toHaveCount(0);
    // l'ancienne collection mène à la nouvelle, les fiches retirées à la boutique (308)
    const old = await page.request.get("/collections/lace-is-more", { maxRedirects: 0 });
    expect(old.status()).toBe(308);
    expect(old.headers()["location"]).toMatch(/\/collections\/hypnotic-lace$/);
    for (const handle of ["robe-thais", "jupe-iris", "corset-elia", "etole-nyx"]) {
      const r = await page.request.get(`/boutique/${handle}`, { maxRedirects: 0 });
      expect(r.status(), handle).toBe(308);
      expect(r.headers()["location"]).toMatch(/\/boutique$/);
    }
    // articles du Journal retirés : vers le Journal
    for (const slug of ["moodboard-lace-is-more", "coulisses-shooting-studio-blanc", "comment-entretenir-la-dentelle"]) {
      const r = await page.request.get(`/journal/${slug}`, { maxRedirects: 0 });
      expect(r.status(), slug).toBe(308);
      expect(r.headers()["location"]).toMatch(/\/journal$/);
    }
    await page.goto("/collections/lace-is-more");
    await expect(page).toHaveURL(/\/collections\/hypnotic-lace$/);
  });

  test("plusieurs pièces d’un geste (silhouette) : une ligne par taille, délai de chacune, dix pièces identiques au plus", async ({ page }) => {
    // parcours « addMany » de la silhouette, couvert par l'API tant qu'aucune silhouette n'est publiée
    const res = await page.request.get("/api/products?handles=body-aura,robe-odessa");
    const products = (await res.json()).products as { handle: string; variants: { id: string; size: string }[] }[];
    const aura = products.find((p) => p.handle === "body-aura")!;
    const odessa = products.find((p) => p.handle === "robe-odessa")!;
    expect((await page.request.post("/api/cart", { data: { type: "clear" } })).ok()).toBeTruthy();
    try {
      const added = await page.request.post("/api/cart", { data: { type: "addMany", variantIds: [aura.variants[0].id, odessa.variants[1].id] } });
      expect(added.ok(), await added.text()).toBeTruthy();
      const { cart } = (await added.json()) as { cart: { lines: { productHandle: string; size: string; quantity: number; leadTime: { min: number; max: number } }[] } };
      expect(cart.lines).toHaveLength(2);
      expect(cart.lines.map((l) => l.productHandle).sort()).toEqual(["body-aura", "robe-odessa"]);
      for (const l of cart.lines) {
        expect(l.quantity).toBe(1);
        expect(l.leadTime.min).toBeGreaterThan(0);
        expect(l.leadTime.max).toBeGreaterThanOrEqual(l.leadTime.min);
      }
      // dix pièces identiques au plus : au-delà, la Maison préfère en parler avec la cliente
      expect((await page.request.post("/api/cart", { data: { type: "add", variantId: aura.variants[0].id, quantity: 9 } })).ok()).toBeTruthy();
      const tooMany = await page.request.post("/api/cart", { data: { type: "addMany", variantIds: [aura.variants[0].id, odessa.variants[1].id] } });
      expect(tooMany.status()).toBe(422);
      expect((await tooMany.json()).error).toMatch(/écrivez à la Maison/);
      // rien n'a été ajouté : le panier garde dix body Aura et une robe Odessa
      const after = (await (await page.request.get("/api/cart")).json()).cart as { lines: { id: string; productHandle: string; quantity: number }[] };
      expect(after.lines.find((l) => l.productHandle === "body-aura")?.quantity).toBe(10);
      expect(after.lines.find((l) => l.productHandle === "robe-odessa")?.quantity).toBe(1);
      // une onzième depuis le panier : la phrase de la Maison, pas un message technique (08/12)
      const ligneAura = after.lines.find((l) => l.productHandle === "body-aura")!;
      const onzieme = await page.request.post("/api/cart", { data: { type: "update", lineId: ligneAura.id, quantity: 11 } });
      expect(onzieme.status()).toBe(422);
      expect((await onzieme.json()).error).toMatch(/^Pour plus de 10 pièces identiques, écrivez à la Maison/);
    } finally {
      await page.request.post("/api/cart", { data: { type: "clear" } });
    }
  });

  test("silhouette achetable en un geste", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/outfits");
    // une silhouette demande une vraie photographie de plusieurs pièces portées ensemble : aucune
    // n'est publiée tant que la Maison ne l'a pas fournie (data/demo/collections.ts, looks)
    test.skip((await page.locator(".silhouette").count()) === 0, "aucune silhouette publiée pour le moment");
    const first = page.locator(".silhouette").first();
    const pickers = first.locator(".outfit .size-picker");
    const n = await pickers.count();
    for (let i = 0; i < n; i++) await pickers.nth(i).locator(".chip").first().click();
    await first.getByRole("button", { name: /Ajouter la silhouette/ }).click();
    await expect(page.locator("dialog.drawer")).toBeVisible();
    await expect(page.locator("dialog.drawer .cart-line")).toHaveCount(n);
  });
});
