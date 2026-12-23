import { expect, test } from "@playwright/test";
import { acceptCookies } from "./helpers";

const PAGES = ["/mentions-legales", "/propriete-intellectuelle", "/cgv", "/cgu", "/confidentialite", "/cookies", "/assistant-ia", "/retractation", "/livraison-retours"];
/** pages légales reliées au pied de page (maquette BAS DE PAGE : colonnes LÉGAL et SERVICE CLIENT) */
const FOOTER = ["/mentions-legales", "/cgv", "/confidentialite", "/livraison-retours"];
/** articles des CGV, dans l'ordre, avec leurs ancres (liens « /cgv#… » des autres pages) */
const ARTICLES = ["champ-application", "prix", "commande", "paiement", "livraison", "transfert-propriete", "retractation", "garanties", "donnees", "propriete-intellectuelle", "droit"];

test.describe("Pages légales", () => {
  for (const path of PAGES) {
    test(`${path} : date de mise à jour, sommaire cliquable, liens depuis le pied de page`, async ({ page }) => {
      await acceptCookies(page);
      await page.goto(path);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator(".legal__updated")).toContainText("Mise à jour le");
      const toc = page.getByRole("navigation", { name: "Sommaire" });
      if (await toc.count()) {
        // chaque lien du sommaire (rubriques et intertitres) mène à une section de la page
        const hrefs = await toc.getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
        for (const h of hrefs) expect(await page.locator(`[id="${h.slice(1)}"]`).count(), h).toBe(1);
        const first = toc.getByRole("link").first();
        const href = await first.getAttribute("href");
        await first.click();
        await expect(page.locator(href!)).toBeInViewport();
      }
      const text = (await page.locator("main").innerText()).replace(/\u00ad/g, "");
      // aucune accolade de gabarit ne doit apparaître à l'écran
      expect(text).not.toMatch(/\{\{|\}\}/);
      // création sur demande : aucune notion de rareté, de précommande ni de série numérotée
      expect(text).not.toMatch(/précommande|épuisé|série numérotée|édition limitée|liste d’attente|pièces restantes|retour en stock/i);
      if (FOOTER.includes(path)) await expect(page.locator(`footer .site-footer__cols a[href="${path}"]`)).toHaveCount(1);
    });
  }

  test("CGV corrigées le 12/11 : onze articles dans l’ordre, avec leurs ancres, en texte de la Maison", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/cgv");
    const titres = page.locator("main .legal__body > section > h2");
    await expect(titres).toHaveCount(ARTICLES.length + 1);
    const textes = (await titres.allInnerTexts()).slice(0, ARTICLES.length);
    textes.forEach((t, i) => expect(t.trim()).toMatch(new RegExp(`^ARTICLE ${i + 1}\\. `)));
    await expect(titres.first()).toHaveText("ARTICLE 1. Champ d’application");
    for (const id of ARTICLES) await expect(page.locator(`section#${id}`)).toHaveCount(1);
    // plus aucun passage officiel : la créatrice a demandé la correction, le contrôle d'écriture s'applique
    await expect(page.locator("main .legal__body [data-officiel]")).toHaveCount(0);
    // version acceptée à la commande
    await expect(page.locator("main")).toContainText("version 2026-12");
    // listes en vraies listes (article 8 : deux garanties ; article 9 : destinataires et droits)
    await expect(page.locator("#garanties ul > li")).toHaveCount(2);
    await expect(page.locator("#donnees ul > li")).toHaveCount(8); // trois destinataires, cinq droits (23/12)
    // coordonnées de la Maison (article 1), tirées du registre légal ; adresse en attente de domiciliation
    const art1 = page.locator("#champ-application");
    await expect(art1).toContainText("awrea.contact@gmail.com");
    await expect(art1).toContainText("Léane Soubrier, entrepreneuse individuelle (EI, micro-entreprise)");
    await expect(art1.locator("mark.todo")).toHaveText("[À COMPLÉTER : adresse de domiciliation]");
    await expect(art1).toContainText("ni fabriqués à l’avance ni tenus en stock");
    // article 2 : franchise en base de TVA
    await expect(page.locator("#prix")).toContainText("TVA non applicable, article 293 B du Code général des impôts.");
    // article 5 : fabrication puis livraison
    await expect(page.locator("#livraison")).toContainText("5 à 10 jours ouvrés à compter de la fin de la fabrication");
    // article 7 : quatorze jours maintenus pour les modèles standards
    await expect(page.locator("#retractation")).toContainText("ne prive pas le Client de ce droit");
    await expect(page.locator("#retractation")).toContainText("article L221-28, 3°");
    // article 8 : encadré des garanties légales
    await expect(page.locator("#garanties .legal__box")).toContainText("Garantie légale de conformité et garantie des vices cachés");
    // article 11 : médiateur pas encore choisi, jamais inventé
    await expect(page.locator("#droit mark.todo")).toHaveText("[À COMPLÉTER : médiateur de la consommation]");
    // ni l'ancien site, ni le stock, ni le hors-taxe
    const text = (await page.locator("main").innerText()).replace(/­/g, "");
    expect(text).not.toMatch(/wixsite|limite des stocks|HT et TTC/);
    // annexe de la Maison : formulaire type adressé à l'entreprise
    await expect(page.getByText("Formulaire de rétractation", { exact: true })).toBeVisible();
    await expect(page.locator(".legal__model")).toContainText("Léane Soubrier");
  });

  test("garantie légale : à un clic du pied de page, écrite comme les autres pages légales, notice européenne en lien", async ({ page, request }) => {
    await acceptCookies(page);
    await page.goto("/cgv");
    await page.locator('footer a[href="/garantie-legale"]').click();
    await expect(page).toHaveURL(/\/garantie-legale$/);
    await expect(page.locator("main .legal__body h2")).toHaveText(["Deux ans de garantie", "Ce que vous pouvez demander", "Les défauts cachés", "Faire une demande", "Les textes officiels"]);
    // « pas une photo bizarre » (23/12) : aucune image dans le texte
    await expect(page.locator("main .legal__body img, main .legal__body svg")).toHaveCount(0);
    const notice = page.locator('main a[href="/legal/garantie-legale-fr.pdf"]');
    await expect(notice).toHaveAttribute("target", "_blank");
    const fichier = await request.get("/legal/garantie-legale-fr.pdf");
    expect(fichier.status()).toBe(200);
    expect(fichier.headers()["content-type"]).toContain("application/pdf");
    await expect(page.locator('main a[href="https://europa.eu/youreurope/garanties"]')).toBeVisible();
  });

  test("CGV : l’ancre de l’article 7 citée par les pages Livraison et Rétractation", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/retractation");
    await page.locator('main a[href="/cgv#retractation"]').first().click();
    await expect(page).toHaveURL(/\/cgv#retractation$/);
    await expect(page.locator("#retractation h2")).toBeInViewport();
    await expect(page.locator("#retractation")).toContainText("Les frais de retour restent à la charge du Client.");
  });

  test("mentions légales : éditrice et hébergeur en fiches, TVA, fabrication à la commande, repères « À COMPLÉTER »", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/mentions-legales");
    // texte de la Maison réécrit le 11/11 : plus aucun passage officiel
    await expect(page.locator("main .legal__body [data-officiel]")).toHaveCount(0);
    // fiche de l'éditrice : intitulés et valeurs du registre légal
    const editrice = page.locator("section#editrice");
    const fiche = editrice.locator("dl.legal__fiche");
    await expect(fiche.locator("dt")).toHaveText(["Nom commercial", "Éditrice et exploitante", "Directrice de la publication", "Adresse", "SIREN", "SIRET", "Immatriculation", "Activité déclarée", "E-mail", "Téléphone"], { ignoreCase: true });
    await expect(editrice).toContainText("Léane Soubrier, entrepreneuse individuelle (EI, micro-entreprise)");
    await expect(editrice).toContainText("100 222 926 00014");
    await expect(editrice).toContainText("Activités spécialisées de design (code APE 7410Z)");
    await expect(editrice).toContainText("06 99 55 74 43");
    // adresse en attente de domiciliation : repère visible, l'ancienne adresse n'apparaît plus
    await expect(editrice.locator("mark.todo")).toHaveText("[À COMPLÉTER : adresse de domiciliation]");
    const text = (await page.locator("main").innerText()).replace(/\u00ad/g, "");
    expect(text).not.toMatch(/Croissy|Déroulède|Wix/);
    // hébergeur réel, contact par son site
    await expect(page.locator("section#hebergement")).toContainText("Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis");
    await expect(page.locator('section#hebergement a[href="https://vercel.com"]')).toHaveCount(1);
    // franchise en base de TVA
    await expect(page.locator("section#tva")).toContainText("TVA non applicable, article 293 B du Code général des impôts.");
    // fabrication à la commande : les modèles standards gardent la rétractation
    await expect(page.locator("section#fabrication")).toContainText("droit de rétractation de quatorze jours");
    await expect(page.locator("section#fabrication")).toContainText("article L221-28, 3°");
    // médiateur pas encore désigné : jamais inventé
    await expect(page.locator("section#mediation mark.todo")).toHaveText("[À COMPLÉTER : médiateur de la consommation]");
    // marque déposée à l'INPI, avec son numéro (réponse de la créatrice du 12/11)
    await expect(page.locator("section#propriete-intellectuelle")).toContainText("Awrea Paris est une marque déposée à l’INPI sous le numéro 5225836.");
    // liens vers les autres textes, et sommaire à jour
    for (const href of ["/cgv", "/confidentialite", "/cookies", "/cgv#garanties", "/livraison-retours", "/retractation", "/mentions-legales#mediation"]) await expect(page.locator(`section#autres-textes a[href="${href}"]`)).toHaveCount(1);
    const toc = page.getByRole("navigation", { name: "Sommaire" });
    await expect(toc.getByRole("link", { name: "Hébergement" })).toHaveAttribute("href", "#hebergement");
    await expect(toc.getByRole("link", { name: "Réclamation et médiation" })).toHaveAttribute("href", "#mediation");
    await page.locator('section#autres-textes a[href="/mentions-legales#mediation"]').click();
    await expect(page.locator("#mediation h2")).toBeInViewport();
  });

  test("livraison et retours : création sur demande, livraison en France métropolitaine, frais de retour", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/livraison-retours");
    await expect(page.locator("#fabrication")).toContainText("Aucune pièce n’attend en stock");
    await expect(page.locator("#fabrication")).toContainText("délai de fabrication");
    await expect(page.locator("#delais")).toContainText("France métropolitaine");
    await expect(page.locator("#retours")).toContainText("Les frais de retour restent à votre charge.");
    // aligné sur l'article 7 des CGV corrigées : rétractation maintenue, remboursement sous quatorze jours
    await expect(page.locator("#retours")).toContainText("même si elles sont fabriquées après votre commande");
    await expect(page.locator("#retours")).toContainText("au plus tard quatorze jours après votre demande");
    await expect(page.locator("#retours")).not.toContainText("n’est pas reprise");
  });

  test("politique cookies : liste par catégorie et gestionnaire de consentement", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/cookies");
    for (const cat of ["Nécessaires", "Mesure d’audience", "Personnalisation"]) await expect(page.locator("caption", { hasText: cat })).toHaveCount(1);
    // ce que le site pose vraiment, et le comptage anonyme dit en toutes lettres (23/12)
    for (const nom of ["awrea_signed_in", "awrea_compte", "awrea_src", "awrea_seen"]) await expect(page.locator(".legal__table code", { hasText: new RegExp(`^${nom}$`) })).toHaveCount(1);
    await expect(page.locator("#comptage")).toContainText("rien n’est déposé sur votre appareil");
    // noms techniques entiers, sur une seule ligne (« AWREA_CONSEN T » jusqu'au 22/12)
    const coupes = await page.locator(".legal__table code").evaluateAll((cs) => cs.filter((c) => c.getClientRects().length > 1).map((c) => c.textContent));
    expect(coupes, "noms de cookies coupés").toEqual([]);
    // la politique ne liste que les outils réellement branchés (cahier du 10/11) : sans pixel
    // publicitaire configuré, aucune catégorie « Publicité »
    const publicite = Boolean(process.env.NEXT_PUBLIC_META_PIXEL_ID || process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID || process.env.NEXT_PUBLIC_GOOGLE_ADS_ID);
    await expect(page.locator("caption", { hasText: "Publicité" })).toHaveCount(publicite ? 1 : 0);
    await page.locator("main").getByRole("button", { name: "Gérer mes cookies" }).click();
    await expect(page.getByRole("region", { name: "Cookies" })).toBeVisible();
  });

  test("rétractation en ligne en deux étapes avec accusé de réception", async ({ page }) => {
    await acceptCookies(page);
    await page.goto("/retractation");
    await page.getByLabel("Nom et prénom").fill("Camille Demo");
    await page.getByLabel("E-mail (pour l’accusé de réception)").fill("camille.demo@exemple.fr");
    await page.getByLabel("Numéro de commande").fill("AW-1031");
    await page.getByRole("button", { name: "Se rétracter du contrat ici" }).click();
    await expect(page.getByText("Vérifiez votre demande avant de la confirmer")).toBeVisible();
    await page.getByRole("button", { name: "Confirmer la rétractation" }).click();
    const accuse = page.getByRole("status").filter({ hasText: "Rétractation enregistrée" });
    await expect(accuse).toBeVisible();
    // la césure de la Maison (components/ui/Justification.tsx) pose, un instant après l'affichage,
    // des traits d'union conditionnels dans « référence » quand le paragraphe est justifié : le texte
    // est lu sans eux, sinon le test dépend de la vitesse de la machine
    await expect.poll(async () => ((await accuse.textContent()) ?? "").replace(/\u00ad/g, "")).toMatch(/référence RET-[0-9A-F]{6}/);
  });
});
