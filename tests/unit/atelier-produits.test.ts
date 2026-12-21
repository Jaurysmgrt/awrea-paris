/**
 * Produits de l'Atelier (refonte du 07/11) : statut des pièces, adresses et noms des copies,
 * description découpée en paragraphes, et depuis le 19/12 les rubriques de la fiche (listes une
 * entrée par ligne, composition à 100 %, textes « à compléter »).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { aCompleter, adresseDeCopie, erreurComposition, LIBELLE_STATUT, lignes, nomDeCopie, paragraphes, realignerParCle, STATUTS, texteMatiere } from "@/lib/commerce/statut-pieces";

test("statuts : trois, chacun nommé", () => {
  assert.deepEqual([...STATUTS], ["en-ligne", "brouillon", "archivee"]);
  for (const s of STATUTS) assert.ok(LIBELLE_STATUT[s]);
});

test("copies : une adresse libre, un nom qui le dit", () => {
  assert.equal(adresseDeCopie("robe-odessa", ["robe-odessa"]), "robe-odessa-copie");
  assert.equal(adresseDeCopie("robe-odessa", ["robe-odessa", "robe-odessa-copie"]), "robe-odessa-copie-2");
  // la copie d'une copie ne s'allonge pas
  assert.equal(adresseDeCopie("robe-odessa-copie", ["robe-odessa", "robe-odessa-copie"]), "robe-odessa-copie-2");
  assert.equal(nomDeCopie("La robe Odessa"), "La robe Odessa (copie)");
  assert.equal(nomDeCopie("La robe Odessa (copie)"), "La robe Odessa (copie)");
});

test("description : paragraphes séparés par une ligne vide", () => {
  assert.deepEqual(paragraphes("Dentelle noire.\nDrapé au dos.\n\n  Créée sur demande.  \n\n\n"), ["Dentelle noire. Drapé au dos.", "Créée sur demande."]);
});

test("photos : chaque texte traduit suit sa photo quand l'ordre change", () => {
  const avant = ["a", "b", "c"];
  const textes = ["front", "back", "detail"];
  // la photo c devient la principale
  assert.deepEqual(realignerParCle(avant, ["c", "a", "b"], textes), ["detail", "front", "back"]);
  // la photo a est retirée
  assert.deepEqual(realignerParCle(avant, ["b", "c"], textes), ["back", "detail"]);
  // une photo nouvelle n'a pas de texte traduit : le site reprend le texte français
  assert.deepEqual(realignerParCle(avant, ["a", "b", "c", "d"], textes), ["front", "back", "detail", ""]);
  // des textes plus courts que les photos
  assert.deepEqual(realignerParCle(avant, ["c", "a"], ["front"]), ["", "front"]);
});

test("fiche : une entrée par ligne, sans le tiret ni la puce tapés en tête", () => {
  assert.deepEqual(lignes("- Lavage à la main\n\n• Séchage à plat  \n* Repassage doux\r\nNettoyage à sec"), ["Lavage à la main", "Séchage à plat", "Repassage doux", "Nettoyage à sec"]);
  assert.deepEqual(lignes("  \n \n"), []);
});

test("fiche : chaque matière une fois, nommée, sans pourcentage (21/12)", () => {
  assert.equal(erreurComposition([]), null);
  assert.equal(erreurComposition([{ name: "Dentelle guipure" }, { name: "Maille stretch satinée" }]), null);
  assert.match(erreurComposition([{ name: "Soie" }, { name: "soie" }]) ?? "", /deux fois/);
  assert.match(erreurComposition([{ name: "" }]) ?? "", /nom de sa matière/);
  assert.match(erreurComposition(Array.from({ length: 9 }, (_, n) => ({ name: `m${n}` }))) ?? "", /8 matières au plus/);
  // une fiche enregistrée avant le 21/12 garde ses anciennes parts : elles ne comptent plus
  assert.equal(erreurComposition([{ name: "Dentelle", percent: 80 }]), null);
});

test("fiche : une matière détaillée en fibres fait 100 % (20/12)", () => {
  const maille = (fibres: { name: string; percent: number }[]) => [{ name: "Maille", fibres }];
  assert.equal(erreurComposition(maille([{ name: "Polyester", percent: 50 }, { name: "Élasthanne", percent: 50 }])), null);
  assert.equal(erreurComposition(maille([])), null);
  assert.match(erreurComposition(maille([{ name: "Polyester", percent: 50 }])) ?? "", /maille.*il fait 50 %/);
  assert.match(erreurComposition(maille([{ name: "", percent: 100 }])) ?? "", /nom de sa fibre/);
  assert.match(erreurComposition(maille([{ name: "Polyester", percent: 50 }, { name: "polyester", percent: 50 }])) ?? "", /deux fois/);
  assert.match(erreurComposition(maille([{ name: "Polyester", percent: 49.5 }, { name: "Lin", percent: 50.5 }])) ?? "", /entier/);
  assert.match(erreurComposition(maille([{ name: "Polyester", percent: Number.NaN }])) ?? "", /entier/);
  assert.match(erreurComposition(maille(Array.from({ length: 7 }, (_, n) => ({ name: `f${n}`, percent: n ? 14 : 16 })))) ?? "", /6 fibres au plus/);
});

test("fiche : une matière se lit par son nom, ses fibres entre parenthèses, sans pourcentage de la matière", () => {
  assert.equal(texteMatiere({ name: "Dentelle guipure" }), "Dentelle guipure");
  assert.equal(texteMatiere({ name: "Maille", fibres: [{ name: "Polyester", percent: 50 }, { name: "Élasthanne", percent: 50 }] }), "Maille (50 % polyester, 50 % élasthanne)");
  assert.equal(texteMatiere({ name: "Soie", fibres: [{ name: "Soie", percent: 100 }] }, "\u202f"), "Soie (100\u202f% soie)");
  // une ancienne part enregistrée n'est plus montrée
  assert.equal(texteMatiere({ name: "Dentelle", percent: 80 }), "Dentelle");
});

test("fiche : un texte « à compléter » est reconnu, un vrai texte non", () => {
  assert.ok(aCompleter("[À COMPLÉTER\u00a0: conseils d’entretien du body Aura]"));
  assert.ok(!aCompleter("Lavage à la main, à l’eau froide."));
});
