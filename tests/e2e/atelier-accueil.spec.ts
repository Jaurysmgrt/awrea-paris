import { expect, test } from "@playwright/test";
import { adminLogin, ATELIER } from "./admin-auth";
import { acceptCookies, test_base, waitForHydration } from "./helpers";

/**
 * Vue d'ensemble de l'Atelier et menu clair (brief de la créatrice du 03/11 et du 07/11) : ce qui attend, les gestes courants, quatre chiffres réels, les dernières
 * commandes ; un menu en six rubriques dont les sous-entrées restent visibles sous leur rubrique.
 */
test("Vue d'ensemble : priorités, raccourcis, chiffres et dernières commandes mènent quelque part", async ({ page }) => {
  await adminLogin(page);
  await page.goto(ATELIER);
  await expect(page.getByRole("heading", { level: 1, name: "Bonjour." })).toBeVisible();
  // démonstration : la page le dit, rien n'est présenté comme réel
  await expect(page.locator("#contenu").getByText(/Démonstration.*des exemples, pas des ventes/)).toBeVisible();

  await expect(page.getByRole("heading", { name: "À faire en priorité" })).toBeVisible();
  const raccourcis = page.getByRole("navigation", { name: "Raccourcis" });
  for (const name of ["Ajouter un produit", "Voir les commandes", "Modifier mon site", "Changer une photo", "Écrire une lettre", "Voir le site"]) await expect(raccourcis.getByRole("link", { name })).toBeVisible();

  const kpis = page.locator(".kpis");
  await expect(kpis.getByText(/^Ventes de /)).toBeVisible();
  for (const label of ["Commandes à traiter", "En confection", "Nouvelles clientes"]) await expect(kpis.getByText(label, { exact: true })).toBeVisible();

  // les dernières commandes ouvrent leur fiche
  const dernieres = page.locator("section").filter({ has: page.getByRole("heading", { name: "Dernières commandes" }) });
  const premiere = dernieres.getByRole("link").filter({ hasText: /AW-\d+/ }).first();
  const numero = (await premiere.innerText()).match(/AW-\d+/)![0];
  await premiere.click();
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(numero) })).toBeVisible();

  // « Ajouter un produit » mène au formulaire de la nouvelle pièce
  await page.goto(ATELIER);
  await raccourcis.getByRole("link", { name: "Ajouter un produit" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nouvelle pièce" })).toBeVisible();
});

/**
 * Réponses de la créatrice du 12/11 : la domiciliation et le médiateur de la consommation ne sont
 * pas encore choisis. Tant que le registre légal ne les a pas, la liste « À faire en priorité » les
 * rappelle, avec la liste officielle des médiateurs pour le second.
 */
test("Vue d'ensemble : domiciliation et médiateur rappelés dans « À faire en priorité »", async ({ page }) => {
  await adminLogin(page);
  await page.goto(ATELIER);
  const todo = page.locator("section").filter({ has: page.getByRole("heading", { name: "À faire en priorité" }) });
  const adresse = todo.getByRole("link", { name: "Choisir l’adresse de la Maison" });
  const mediateur = todo.getByRole("link", { name: "Choisir un médiateur de la consommation" });
  await expect(adresse).toBeVisible();
  await expect(mediateur).toBeVisible();
  await expect(adresse).toHaveAttribute("href", "/mentions-legales#editrice");
  await expect(mediateur).toHaveAttribute("href", "/mentions-legales#mediation");
  // la liste officielle des médiateurs référencés, dans un nouvel onglet
  const liste = todo.getByRole("link", { name: "Liste officielle des médiateurs" });
  await expect(liste).toBeVisible();
  await expect(liste).toHaveAttribute("href", "https://www.economie.gouv.fr/mediation-conso/mediateurs-references");
  await expect(liste).toHaveAttribute("target", "_blank");

  // le rappel mène à l'endroit du site où l'adresse manque encore
  await adresse.click();
  await expect(page).toHaveURL(/\/mentions-legales#editrice$/);
  await expect(page.locator("section#editrice mark.todo")).toHaveText("[À COMPLÉTER : adresse de domiciliation]");
  await page.goto(ATELIER);
  await todo.getByRole("link", { name: "Choisir un médiateur de la consommation" }).click();
  await expect(page).toHaveURL(/\/mentions-legales#mediation$/);
  await expect(page.locator("section#mediation mark.todo")).toHaveText("[À COMPLÉTER : médiateur de la consommation]");
});

test("menu clair : six rubriques, sous-entrées toujours visibles, titres identiques aux pages", async ({ page }) => {
  await adminLogin(page);
  await page.goto(ATELIER);
  const side = page.locator(".admin__side");
  await expect(side).toHaveAttribute("data-theme", "ivory");
  const nav = page.getByRole("navigation", { name: "Menu de l’Atelier" });
  for (const titre of ["Ma boutique", "Mon site", "Mon activité", "Intelligence artificielle", "Paramètres"]) await expect(nav.getByText(titre, { exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Vue d’ensemble", exact: true })).toHaveAttribute("aria-current", "page");
  // aucune entrée vide ni ancienne rubrique
  await expect(nav.getByText(/Coulisses|Fichier clientes|Aujourd’hui/)).toHaveCount(0);
  // les sous-entrées se voient dès l'accueil : « Où sont mes factures ? » a sa réponse (23/11)
  for (const name of [/^Retours/, /^Factures/, /^Paiements/, /^Avant-premières/]) await expect(nav.getByRole("link", { name })).toBeVisible();
  // les statistiques se voient sans faire défiler le menu (23/12)
  await expect(nav.getByRole("link", { name: "Statistiques", exact: true })).toBeInViewport();
  // « Se déconnecter » reste à portée sans faire défiler la colonne
  await expect(nav.getByRole("button", { name: "Se déconnecter" })).toBeInViewport();

  // chaque entrée ouvre la page qui porte son nom
  for (const [name, titre] of [
    ["Statistiques", "Statistiques"],
    ["Produits", "Produits"],
    ["Commandes", "Commandes"],
    ["Clientes", "Clientes"],
    ["Pages", "Pages"],
    ["Rendez-vous", "Rendez-vous"],
    ["Messages", "Messages"],
    ["À valider", "À valider"],
    ["Agents", "Agents"],
    ["Réglages", "Réglages"],
  ] as const) {
    // le nombre de choses à traiter peut suivre le nom (« Messages 3 à traiter »)
    await nav.getByRole("link", { name: new RegExp(`^${name}(\\s|$)`) }).click();
    await expect(page.getByRole("heading", { level: 1, name: titre, exact: true }), name).toBeVisible();
  }

  // une sous-entrée ouvre sa page et s'allume
  await nav.getByRole("link", { name: /^Retours/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Retours" })).toBeVisible();
  await expect(nav.getByRole("link", { name: /^Retours/ })).toHaveAttribute("aria-current", "page");
});

test("téléphone : menu replié derrière un bouton, Vue d'ensemble sans débordement", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await adminLogin(page);
  await page.goto(ATELIER);
  const nav = page.getByRole("navigation", { name: "Menu de l’Atelier" });
  await expect(nav.getByRole("link", { name: "Produits", exact: true })).toBeHidden();
  await nav.getByRole("button", { name: "Menu" }).click();
  await expect(nav.getByRole("link", { name: "Produits", exact: true })).toBeVisible();
  await nav.getByRole("button", { name: "Fermer le menu" }).click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

/**
 * Réglages › Connexions (parcours UX du 23/11) : la page ne s'élargissait plus sur téléphone
 * (1 239 px) et ne montrait que des noms de variables. Chaque service dit son état en mots simples et
 * ce qu'il apporte ; les noms techniques restent dans un détail replié, pour la personne qui
 * s'occupe du site.
 */
test("Réglages › Connexions : aucun débordement, des mots simples, le technique replié", async ({ page }) => {
  await adminLogin(page);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${ATELIER}/reglages`);
    const bloc = page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: "Connexions" }) });
    await bloc.getByText("Voir chaque service", { exact: true }).click();
    const paiement = bloc.locator(".connexion").filter({ has: page.getByText("Paiement en ligne", { exact: true }) });
    await expect(paiement).toHaveCount(1);
    await expect(paiement).toContainText(/Branché|Pas encore branché/);
    await expect(paiement).toContainText("Les clientes règlent leur commande");
    await expect(bloc.getByRole("heading", { name: "À faire par la personne qui s’occupe du site" })).toBeVisible();
    // aucun nom de variable visible tant que le détail technique est replié
    const visible = await bloc.evaluate((el) => (el as HTMLElement).innerText);
    expect(visible, `${width}`).not.toMatch(/[A-Z]{2,}_[A-Z_]+|ACTIVATION\.md|\.data\/store/);
    await bloc.getByText("Détail technique", { exact: true }).click();
    await expect(bloc.getByText(/STRIPE_SECRET_KEY/)).toBeVisible();
    // toutes les parties repliées ouvertes, la page garde la largeur de l'écran
    for (const d of await page.locator("details.replie").all()) await d.evaluate((e) => ((e as HTMLDetailsElement).open = true));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${width}`).toBeLessThanOrEqual(0);
  }
});

/**
 * Visites du site (23/12, « Fait en sorte que ça fonctionne ») : tout le monde est compté, sans accord
 * ni trace sur l'appareil ; ni les robots, ni les visites depuis un appareil où l'Atelier est ouvert.
 */
test("Visites du site : comptées pour tout le monde, sans rien poser sur l'appareil", async ({ page, browser }) => {
  await adminLogin(page);
  const lire = async () => {
    await page.goto(`${ATELIER}/statistiques?vue=semaine`);
    const chiffre = async (nom: string) => Number(await page.locator(".kpis > div").filter({ has: page.getByText(nom, { exact: true }) }).locator("dd").first().textContent());
    const instagram = page.getByRole("region", { name: "D’où viennent les visites" }).locator("li").filter({ hasText: "Instagram" }).locator(".liste-simple__montant");
    const aria = page.getByRole("region", { name: "Les pièces qui plaisent" }).getByRole("row").filter({ hasText: "La robe Aria" }).getByRole("cell");
    return { visites: await chiffre("Visites"), vues: await chiffre("Pièces regardées"), paniers: await chiffre("Ajouts au panier"), aria: (await aria.allTextContents()).map(Number), instagram: (await instagram.count()) ? Number(await instagram.textContent()) : 0 };
  };
  const avant = await lire();

  const visite = await browser.newContext({ baseURL: test_base() });
  const cliente = await visite.newPage();
  await acceptCookies(cliente); // tout refusé
  const envoi = () => cliente.waitForResponse((r) => r.url().endsWith("/api/track"));
  let recu = envoi();
  await cliente.goto("/boutique", { referer: "https://l.instagram.com/" });
  expect((await recu).status()).toBeLessThan(300);
  recu = envoi();
  await cliente.locator('main a[href="/boutique/robe-aria"]').first().click();
  await recu;
  await cliente.waitForURL("**/boutique/robe-aria");
  await waitForHydration(cliente);
  // le voile du changement de page se lève d'abord : la case est sous son étiquette, touchée de force
  await expect(cliente.locator("html")).not.toHaveAttribute("data-voile");
  const taille = cliente.locator("main").getByRole("radio").first();
  await expect(async () => {
    await taille.check({ force: true, timeout: 1000 });
  }).toPass();
  recu = envoi();
  await cliente.locator("main").getByRole("button", { name: /^Ajouter au panier/ }).first().click();
  await recu;
  const traces = await cliente.evaluate(() => [...Object.keys(sessionStorage), ...Object.keys(localStorage)].filter((k) => /visite|view|src|seen/.test(k)));
  expect(traces).toEqual([]);
  await visite.close();

  await expect.poll(async () => (await lire()).vues).toBeGreaterThan(avant.vues);
  const apres = await lire();
  expect(apres.visites).toBeGreaterThan(avant.visites);
  expect(apres.instagram).toBeGreaterThan(avant.instagram);
  expect(apres.paniers).toBeGreaterThan(avant.paniers);
  // la pièce, dans le classement : une vue et un ajout au panier de plus
  expect(apres.aria[0]).toBeGreaterThan(avant.aria[0]);
  expect(apres.aria[1]).toBeGreaterThan(avant.aria[1]);

  // la courbe : le dernier jour se lit au clavier, et tous les nombres dans le tableau
  const courbe = page.getByRole("group", { name: /^Visites par jour/ });
  await courbe.focus();
  await page.keyboard.press("ArrowRight");
  await expect(courbe.getByRole("status")).toContainText(new RegExp(`${apres.visites}\\svisites?`));
  // un clic sur une colonne range les pièces par ce nombre
  const pieces = page.getByRole("region", { name: "Les pièces qui plaisent" });
  await pieces.getByRole("button", { name: "Vues" }).click();
  const vues = (await pieces.locator("tbody tr td:nth-child(2)").allTextContents()).map(Number);
  expect(vues).toEqual([...vues].sort((a, b) => b - a));
  // l'année, un mois, la semaine : le choix change sous le doigt et les chiffres suivent (23/12)
  const choix = page.getByRole("group", { name: "Regarder par" });
  const periode = page.getByRole("group", { name: "Période" });
  const total = page.locator(".kpis dd").first();
  const maintenant = new Date();
  const annee = String(maintenant.getFullYear());
  await choix.getByRole("button", { name: "Année" }).click();
  await expect(page.getByRole("heading", { name: "Visites par mois" })).toBeVisible();
  await expect(periode.getByLabel("Année").locator("option:checked")).toHaveText(annee);
  await expect(total).toHaveText(String(apres.visites));
  await choix.getByRole("button", { name: "Mois" }).click();
  await expect(choix.getByRole("button", { name: "Mois" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Visites par jour" })).toBeVisible();
  await expect(page.locator(".periode__chiffres")).toHaveAttribute("aria-busy", "false");
  if (maintenant.getMonth() > 0) {
    // un mois sans visite : les nombres retombent à zéro, puis reviennent avec le mois en cours
    const actuel = await periode.getByLabel("Mois").inputValue();
    await periode.getByLabel("Mois").selectOption({ label: "janvier" });
    await expect(page).toHaveURL(new RegExp(`vue=mois&le=${annee}-01-01`));
    await expect(total).toHaveText("0");
    await expect(page.getByText("Aucune visite comptée sur cette période.")).toBeVisible();
    await periode.getByRole("button", { name: /^Avancer : février/ }).click();
    await expect(periode.getByLabel("Mois").locator("option:checked")).toHaveText("février");
    await page.getByRole("button", { name: "Revenir à ce mois-ci" }).click();
    await expect(periode.getByLabel("Mois")).toHaveValue(actuel);
    await expect(total).not.toHaveText("0");
    await expect(page.getByRole("button", { name: "Revenir à ce mois-ci" })).toHaveCount(0);
  }
  await expect(periode.getByRole("button", { name: "Rien après" })).toBeDisabled();
  // la vue d'ensemble y mène
  await page.goto(ATELIER);
  await page.getByRole("link", { name: "Toutes les statistiques" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Statistiques" })).toBeVisible();

  const visiteuse = await browser.newContext({ baseURL: test_base() });
  // un robot n'est pas compté ; l'adresse d'une pièce inconnue non plus
  const robot = await browser.newContext({ baseURL: test_base(), userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" });
  const stable = await lire();
  await robot.request.post("/api/track", { data: { handle: "robe-aria" }, headers: { origin: test_base() } });
  await visiteuse.request.post("/api/track", { data: { handle: "piece-inconnue" }, headers: { origin: test_base() } });
  expect((await lire()).vues).toBe(stable.vues);
  await visiteuse.close();
  await robot.close();
});
