/** Version anglaise du site (/en) : adresses, traductions des fiches, formats, noms de pièces. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { estRobot, isLocalizable, localizeHref, localizePath, preferredLocale, splitLocale, stripLocale, switchLocale } from "@/lib/i18n/routing";
import { pieceTitle, translateCollection, translatePiece, translatePieces } from "@/lib/commerce/translations";
import { delaiLivraisonTexte } from "@/lib/commerce/delais-livraison";
import { shop } from "@/content/settings";
import { readFileSync } from "node:fs";
import { formatDate, formatPrice } from "@/lib/format";
import { fill } from "@/lib/edition/fill";
import { parisDate } from "@/components/drops/regles";
import { products } from "@/data/demo/products";
import { collections } from "@/data/demo/collections";

const NB = " ";

test("langue d'une adresse : /en et ses pages, le français partout ailleurs", () => {
  assert.deepEqual(splitLocale("/en"), { locale: "en", path: "/" });
  assert.deepEqual(splitLocale("/en/boutique/body-aura"), { locale: "en", path: "/boutique/body-aura" });
  assert.deepEqual(splitLocale("/boutique"), { locale: "fr", path: "/boutique" });
  // « /entretien » n'est pas une page anglaise
  assert.deepEqual(splitLocale("/entretien"), { locale: "fr", path: "/entretien" });
  assert.equal(stripLocale("/en/la-maison"), "/la-maison");
});

test("liens internes : préfixés sous /en, jamais l'API, l'Atelier, les fichiers ni les adresses externes", () => {
  assert.equal(localizePath("/", "en"), "/en");
  assert.equal(localizePath("/boutique", "en"), "/en/boutique");
  assert.equal(localizePath("/boutique?taille=S#pieces", "en"), "/en/boutique?taille=S#pieces");
  assert.equal(localizePath("/?q=1", "en"), "/en?q=1");
  assert.equal(localizePath("/en/boutique", "en"), "/en/boutique");
  for (const href of ["/api/factures/1", "/gestion", "/prive-abcdefabcdef12/commandes", "/media/img/aura-1.webp", "/llms.txt", "https://www.instagram.com/awrea.paris", "mailto:contact@awreaparis.com", "#contenu", "?q=robe", "//exemple.fr/x"]) {
    assert.equal(localizePath(href, "en"), href, href);
  }
  assert.equal(localizePath("/boutique", "fr"), "/boutique");
  assert.equal(isLocalizable("/cgv"), true);
  assert.deepEqual(localizeHref({ pathname: "/contact", query: { a: "1" } }, "en"), { pathname: "/en/contact", query: { a: "1" } });
});

test("langue de l'appareil, à chaque page : la première langue du téléphone ou de l'ordinateur que le site propose", () => {
  assert.equal(preferredLocale("fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7"), "fr");
  assert.equal(preferredLocale("en-US,en;q=0.9"), "en");
  assert.equal(preferredLocale("en-GB"), "en");
  // une Suissesse alémanique qui lit aussi le français : le français
  assert.equal(preferredLocale("de-CH,de;q=0.9,fr;q=0.8,en;q=0.7"), "fr");
  // l'ordre des poids compte, pas l'ordre d'écriture
  assert.equal(preferredLocale("en;q=0.5,fr;q=0.9"), "fr");
  // aucune langue proposée : l'anglais, langue internationale du site
  assert.equal(preferredLocale("de-DE,de;q=0.9"), "en");
  assert.equal(preferredLocale("ja"), "en");
  // aucune préférence (robots d'indexation) : la page demandée, telle quelle
  assert.equal(preferredLocale(null), null);
  assert.equal(preferredLocale(""), null);
  assert.equal(preferredLocale("*"), null);
  assert.equal(preferredLocale("fr;q=0"), null);
});

test("robots d'indexation et d'aperçu reconnus, navigateurs jamais pris pour des robots", () => {
  for (const ua of ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Mozilla/5.0 (compatible; bingbot/2.0)", "facebookexternalhit/1.1", "Mozilla/5.0 (compatible; Applebot/0.1)"]) assert.equal(estRobot(ua), true, ua);
  for (const ua of ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36", "", null]) assert.equal(estRobot(ua), false, String(ua));
});

test("même page dans l'autre langue (hreflang)", () => {
  assert.equal(switchLocale("/boutique", "en"), "/en/boutique");
  assert.equal(switchLocale("/en/boutique", "fr"), "/boutique");
  assert.equal(switchLocale("/en", "fr"), "/");
  assert.equal(switchLocale("/", "en"), "/en");
});

test("fiches traduites : les textes changent, jamais le prix, les tailles ni les photos ; repli sur le français", () => {
  const aura = products.find((p) => p.handle === "body-aura")!;
  const en = translatePiece(aura, { title: "The Aura bodysuit", description: ["One.", "Two."], images: ["The Aura bodysuit, worn"], seo: { title: "Aura" } });
  assert.equal(en.title, "The Aura bodysuit");
  assert.deepEqual(en.description, ["One.", "Two."]);
  assert.equal(en.images[0].alt, "The Aura bodysuit, worn");
  assert.equal(en.images[0].src, aura.images[0].src);
  assert.equal(en.price, aura.price);
  assert.deepEqual(en.variants, aura.variants);
  assert.equal(en.tagline, aura.tagline, "champ absent : texte français");
  assert.equal(en.seo.description, aura.seo.description);
  // champs vides : repli
  assert.equal(translatePiece(aura, { title: "  ", description: [] }).title, aura.title);
  assert.deepEqual(translatePiece(aura, { description: [] }).description, aura.description);
  // sans document : la liste telle quelle
  assert.equal(translatePieces(products, null), products);
  const lace = translateCollection(collections[0], { lead: "Delicacy, the power of gold." });
  assert.equal(lace.lead, "Delicacy, the power of gold.");
  assert.equal(lace.title, collections[0].title);
});

test("formats : euros et dates britanniques sous /en, français par défaut", () => {
  // compte rond sans « ,00 » (décision du 13/12), centimes gardés quand il y en a et sur les pièces comptables
  assert.equal(formatPrice(7000, "en"), "€70");
  assert.match(formatPrice(7000), /^70\s€$/u);
  assert.match(formatPrice(990), /^9,90\s€$/u);
  assert.equal(formatPrice(990, "en"), "€9.90");
  assert.match(formatPrice(120_000), /^1\s200\s€$/u);
  assert.match(formatPrice(7000, undefined, { centimes: true }), /^70,00\s€$/u);
  assert.equal(formatDate("2026-09-06", "en"), "6 September 2026");
  assert.equal(formatDate("2026-09-06"), "6 septembre 2026");
  const NOW = Date.parse("2026-10-01T10:00:00Z");
  assert.deepEqual(parisDate("2026-10-16T12:30:00Z", NOW, "en"), { jour: `Friday 16${NB}October`, heure: `2.30${NB}pm` });
  assert.deepEqual(parisDate("2026-11-05T17:00:00Z", NOW, "en"), { jour: `Thursday 5${NB}November`, heure: `6${NB}pm` });
  assert.deepEqual(parisDate("2026-11-05T17:00:00Z", NOW), { jour: `jeudi 5${NB}novembre`, heure: `18${NB}h` });
});

test("nom de pièce anglais au milieu d'une phrase : l'article perd sa capitale", () => {
  assert.equal(fill("See {piece}", { piece: "The Aura bodysuit" }), "See the Aura bodysuit");
  assert.equal(fill("Size, {piece}", { piece: "The Aura bodysuit" }), "Size, the Aura bodysuit");
  assert.equal(fill("{piece} is in your bag.", { piece: "The Aura bodysuit" }), "The Aura bodysuit is in your bag.");
  assert.equal(fill("Done. {piece} is in your bag.", { piece: "The Aura bodysuit" }), "Done. The Aura bodysuit is in your bag.");
  assert.equal(fill("Voir {piece}", { piece: "Le body Aura" }), "Voir Le body Aura");
});

test("photos et vidéos : le fichier vient toujours du français, seule la description se traduit", async () => {
  const { withFallback } = await import("@/lib/edition/merge");
  const fr = { image: { src: "/media/img/nouvelle", alt: "Les sacs de la Maison", width: 1600, height: 2400 }, video: { src: "/media/video/atelier-1.mp4", poster: "/media/video/atelier-1.webp" }, titre: "Contact" };
  const en = { image: { src: "/media/img/ancienne", alt: "The Maison’s bags", width: 800, height: 1200, provisoire: true }, video: { src: "/media/video/autre.mp4", poster: "/x.webp" }, titre: "Contact us" };
  assert.deepEqual(withFallback(en, fr), {
    image: { src: "/media/img/nouvelle", alt: "The Maison’s bags", width: 1600, height: 2400 },
    video: { src: "/media/video/atelier-1.mp4", poster: "/media/video/atelier-1.webp" },
    titre: "Contact us",
  });
  // description anglaise vide : celle du français
  assert.deepEqual(withFallback({ image: { ...en.image, alt: " " } }, { image: fr.image }), { image: fr.image });
});

test("commande sous /en : modes de livraison et délais en anglais, nom de pièce traduit, repli sur le français", () => {
  const lire = (lang: string) => JSON.parse(readFileSync(new URL(`../../content/site/${lang}/commerce.json`, import.meta.url), "utf8")).commande as { modes: Record<string, string>; delaiModes: { plage: string; fixe: string; un: string; heures: string } };
  const [fr, en] = [lire("fr"), lire("en")];
  for (const r of shop.shippingRates) {
    // le nom français du document est celui des réglages : la commande enregistrée garde ce nom
    assert.equal(fr.modes[r.id], r.label, r.id);
    assert.ok(en.modes[r.id]?.trim(), `${r.id} traduit`);
    assert.doesNotMatch(delaiLivraisonTexte(r.delay, en.delaiModes), /jour|ouvr|exp[ée]dition/, `${r.id} : délai en anglais`);
  }
  assert.equal(delaiLivraisonTexte("2 à 3 jours ouvrés après expédition", en.delaiModes), `2${NB}to${NB}3${NB}working days after dispatch`);
  assert.equal(delaiLivraisonTexte("24 h après expédition", en.delaiModes), `24${NB}hours after dispatch`);
  assert.equal(delaiLivraisonTexte("2 à 3 jours ouvrés après expédition", fr.delaiModes), `2${NB}à${NB}3${NB}jours ouvrés après expédition`);
  const doc = { pieces: { "top-kira": { title: "The Kira top" } } };
  assert.equal(pieceTitle(doc as never, "top-kira", "Le top Kira"), "The Kira top");
  assert.equal(pieceTitle(doc as never, "robe-aria", "La robe Aria"), "La robe Aria");
  assert.equal(pieceTitle(null, "top-kira", "Le top Kira"), "Le top Kira");
});
