import { expect, test } from "@playwright/test";
import { accepterConfirmation, adminLogin, ATELIER } from "./admin-auth";
import { acceptCookies, confirmerInscription, inscrire, outbox, signUp, waitForHydration } from "./helpers";

/**
 * Clientes de l'Atelier (lot 3 de la refonte) : recherche, catégories d'activité, fiche avec ses
 * commandes et vos notes, données remises à sa demande, effacement gardé par l'adresse recopiée.
 * Cliente de démonstration : Inès M. (commandes AW-1032 et AW-1039, sans compte).
 */
test("clientes : recherche, catégorie, fiche, note interne, données et effacement gardé", async ({ page }) => {
  await adminLogin(page);
  await page.goto(`${ATELIER}/clientes`);
  await expect(page.getByRole("heading", { level: 1, name: "Clientes" })).toBeVisible();
  const categories = page.getByRole("navigation", { name: "Catégories de clientes" });
  await expect(categories.getByRole("link", { name: /^Toutes \(\d+\)$/ })).toHaveAttribute("aria-current", "true");

  // recherche sans accent, puis la catégorie « Régulières » (deux commandes)
  await page.getByLabel("Chercher une cliente").fill("ines");
  await page.getByRole("button", { name: "Chercher" }).click();
  await expect(page).toHaveURL(/q=ines/);
  await categories.getByRole("link", { name: /^Régulières/ }).click();
  await expect(page).toHaveURL(/categorie=reguliere/);
  const ines = page.getByRole("link", { name: "Inès", exact: true });
  await expect(ines).toBeVisible();
  await expect(page.getByRole("row", { name: /Inès/ })).toContainText("Régulière");

  // la fiche : ses commandes, et une note interne gardée après rechargement
  await ines.click();
  await expect(page.getByRole("heading", { level: 1, name: "Inès" })).toBeVisible();
  await expect(page.getByRole("link", { name: "AW-1039" })).toBeVisible();
  await expect(page.getByText(/aucun\s: elle a commandé sans créer de compte/)).toBeVisible();
  const note = `Préfère être appelée le matin ${Date.now().toString(36)}`;
  await page.getByLabel("Nouvelle note").fill(note);
  await page.getByRole("button", { name: "Ajouter la note" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Note ajoutée." })).toBeVisible();
  await page.reload();
  await expect(page.locator(".commande-notes").last()).toContainText(note);

  // ses données, remises en fichier
  const id = decodeURIComponent(page.url().split("/").pop()!);
  const donnees = await page.request.get(`${ATELIER}/api/clientes/${encodeURIComponent(id)}/donnees`);
  expect(donnees.status()).toBe(200);
  expect(donnees.headers()["content-disposition"]).toMatch(/^attachment/);
  const json = await donnees.json();
  expect(json.orders.map((o: { number: string }) => o.number)).toContain("AW-1039");

  // l'effacement : refusé sans la bonne adresse, et sans compte il n'y a rien à effacer
  const mauvaise = await page.request.post(`${ATELIER}/api/clientes/${encodeURIComponent(id)}/effacer`, { data: { email: "quelquun@exemple.fr" } });
  expect(mauvaise.status()).toBe(400);
  expect((await mauvaise.json()).error).toMatch(/ne correspond pas/);
  const sansCompte = await page.request.post(`${ATELIER}/api/clientes/${encodeURIComponent(id)}/effacer`, { data: { email: "ines.demo@exemple.fr" } });
  expect(sansCompte.status()).toBe(400);
  expect((await sansCompte.json()).error).toMatch(/pas de compte/);
  await expect(page.getByText(/Sans compte, il n’y a rien à effacer/)).toBeVisible();
});

test("CRM : une inscrite à la lettre a sa fiche, ses segments, sa preuve, et l'Atelier peut la désinscrire", async ({ page }) => {
  test.setTimeout(90_000);
  const email = `prospect.${Date.now().toString(36)}@exemple.fr`;
  // inscription à la lettre (formulaire complet), confirmée par le lien de l'e-mail
  const r = await inscrire(page, { nom: "Prospect", prenom: "Ella", email: email.toUpperCase(), consent: true, source: "footer" });
  expect(r.ok(), await r.text()).toBeTruthy();
  await confirmerInscription(page, email);
  // une seconde inscription de la même adresse ne crée pas de seconde fiche
  // et une demande d'un tiers (autre prénom) ne réécrit pas la fiche d'une abonnée
  await inscrire(page, { nom: "Pirate", prenom: "Autre", email: ` ${email} `, consent: true, source: "fenetre" });
  // déjà abonnée et confirmée : aucun nouvel e-mail (ni confirmation, ni privilège proposé)
  expect(outbox().filter((m) => m.to === email && m.subject === "Confirmez votre inscription")).toHaveLength(1);

  await adminLogin(page);
  await page.goto(`${ATELIER}/clientes?q=${encodeURIComponent(email)}`);
  const segments = page.getByRole("navigation", { name: "Lettre et commandes" });
  await expect(segments.getByRole("link", { name: "Prospects (1)" })).toBeVisible();
  await expect(segments.getByRole("link", { name: "Abonnées (1)" })).toBeVisible();
  await expect(segments.getByRole("link", { name: "Nouvelles inscrites (1)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ella Prospect" })).toHaveCount(1);
  await expect(page.getByRole("row", { name: /Ella Prospect/ })).toContainText("Abonnée");

  // la fiche : statut, preuve du consentement, histoire
  await page.getByRole("link", { name: "Ella Prospect" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ella Prospect" })).toBeVisible();
  await expect(page.getByText("Oui je souhaite m’inscrire à la Newsletter", { exact: false })).toBeVisible();
  await expect(page.getByText(/Inscription confirmée par le lien de l’e-mail/)).toBeVisible();
  await expect(page.getByText(/Privilège de bienvenue ouvert/)).toBeVisible();

  // corriger le téléphone : la correction est repliée en bas de la fiche, ses commandes en haut (23/11)
  await page.getByText("Prénom, nom ou téléphone à corriger", { exact: true }).click();
  await page.getByLabel("Téléphone").fill("06 12 34 56 78");
  await page.getByRole("button", { name: "Enregistrer la fiche" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Fiche enregistrée." })).toBeVisible();

  // désinscrire : jamais l'inverse (aucun bouton pour inscrire)
  await page.getByRole("button", { name: "Désinscrire de la lettre" }).click();
  await accepterConfirmation(page);
  await expect(page.getByText(/Désinscrite\s: elle ne reçoit plus rien/)).toBeVisible();
  await expect(page.getByRole("button", { name: /inscrire/i })).toHaveCount(0);

  // les inscrites de la lettre ne la comptent plus
  await page.goto(`${ATELIER}/e-mails/inscrites`);
  await expect(page.getByRole("row", { name: new RegExp(email.replace(/\./g, "\\.")) })).toHaveCount(0);
  await page.goto(`${ATELIER}/clientes?segment=desinscrites&q=${encodeURIComponent(email)}`);
  await expect(page.getByRole("link", { name: "Ella Prospect" })).toBeVisible();
});

test("clientes : une fiche inconnue n'existe pas, une visiteuse n'a accès à rien", async ({ page, browser }) => {
  await adminLogin(page);
  expect((await page.goto(`${ATELIER}/clientes/inconnue-0000`))?.status()).toBe(404);
  const visiteuse = await browser.newContext();
  try {
    const r = await visiteuse.request.get(`${ATELIER}/api/clientes/d_000000/donnees`);
    expect([401, 404]).toContain(r.status());
    expect(r.headers()["content-type"] ?? "").not.toMatch(/attachment/);
  } finally {
    await visiteuse.close();
  }
});

test("clientes : anniversaire, adresse, tailles et envies d'un compte se lisent dans l'Atelier (23/12)", async ({ page }) => {
  test.setTimeout(90_000);
  const email = `complete.${Date.now().toString(36)}@exemple.fr`;
  await acceptCookies(page);
  await signUp(page, email);
  const headers = { origin: new URL(page.url()).origin };
  const profil = { firstName: "Jeanne", lastName: "Complète", phone: "06 12 34 56 78", birthday: "1904-09-17", sizes: { robe: "S", mesures: { taille: 66 } } };
  expect((await page.request.patch("/api/account/profile", { headers, data: profil })).ok()).toBeTruthy();
  const adresse = { label: "", firstName: "Jeanne", lastName: "Complète", line1: "4 quai des Brumes", line2: "", postalCode: "67000", city: "Strasbourg", country: "FR", phone: "", isDefault: true };
  expect((await page.request.put("/api/account/addresses", { headers, data: adresse })).ok()).toBeTruthy();
  expect((await page.request.put("/api/account/wishlist", { headers, data: { handles: ["robe-odessa"] } })).ok()).toBeTruthy();

  await adminLogin(page);
  await page.goto(`${ATELIER}/clientes?q=strasbourg`);
  const ligne = page.getByRole("row", { name: /Jeanne Complète/ }).filter({ hasText: email.split("@")[0] });
  await expect(ligne).toContainText("17 septembre");
  await expect(ligne).not.toContainText("1904");
  await expect(ligne).toContainText("67000 Strasbourg");
  await expect(ligne).toContainText("06 12 34 56 78");
  await ligne.getByRole("link", { name: "Jeanne Complète" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Jeanne Complète" })).toBeVisible();
  const coordonnees = page.getByRole("region", { name: "Coordonnées" });
  for (const t of ["17 septembre", "4 quai des Brumes", "67000 Strasbourg", "France"]) await expect(coordonnees).toContainText(t);
  const gouts = page.getByRole("region", { name: "Tailles et envies" });
  await expect(gouts).toContainText("taille 66 cm");
  await expect(gouts.getByRole("link", { name: /Odessa/ })).toHaveAttribute("href", /\/catalogue\/robe-odessa$/);
  // le geste des menus : rien n'est souligné, une fiche se lit sans trait
  await waitForHydration(page);
  const soulignes = await page.evaluate(() => [...document.querySelectorAll(".admin a, .admin button, .admin a *")].filter((e) => getComputedStyle(e).textDecorationLine.includes("underline")).length);
  expect(soulignes).toBe(0);
});
