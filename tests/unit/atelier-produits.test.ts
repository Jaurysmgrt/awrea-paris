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

test("fiche : la composition fait 100 %, chaque matière une fois", () => {
  assert.equal(erreurComposition([]), null);
  assert.equal(erreurComposition([{ name: "Dentelle", percent: 80 }, { name: "Élasthanne", percent: 20 }]), null);
  assert.match(erreurComposition([{ name: "Dentelle", percent: 80 }]) ?? "", /fait 80 %/);
  assert.match(erreurComposition([{ name: "Soie", percent: 50 }, { name: "soie", percent: 50 }]) ?? "", /deux fois/);
  assert.match(erreurComposition([{ name: "", percent: 100 }]) ?? "", /nom de sa matière/);
  assert.match(erreurComposition([{ name: "Soie", percent: 99.5 }, { name: "Lin", percent: 0.5 }]) ?? "", /entier/);
  assert.match(erreurComposition([{ name: "Soie", percent: Number.NaN }]) ?? "", /entier/);
});

test("fiche : une matière détaillée en fibres fait aussi 100 % (20/12)", () => {
  const maille = (fibres: { name: string; percent: number }[]) => [{ name: "Maille", percent: 100, fibres }];
  assert.equal(erreurComposition(maille([{ name: "Polyester", percent: 50 }, { name: "Élasthanne", percent: 50 }])), null);
  assert.equal(erreurComposition(maille([])), null);
  assert.match(erreurComposition(maille([{ name: "Polyester", percent: 50 }])) ?? "", /maille.*il fait 50 %/);
  assert.match(erreurComposition(maille([{ name: "", percent: 100 }])) ?? "", /nom de sa fibre/);
  assert.match(erreurComposition(maille([{ name: "Polyester", percent: 50 }, { name: "polyester", percent: 50 }])) ?? "", /deux fois/);
  assert.match(erreurComposition(maille([{ name: "Polyester", percent: 49.5 }, { name: "Lin", percent: 50.5 }])) ?? "", /entier/);
  assert.match(erreurComposition(maille(Array.from({ length: 7 }, (_, n) => ({ name: `f${n}`, percent: n ? 14 : 16 })))) ?? "", /6 fibres au plus/);
  // la composition elle-même reste vérifiée d'abord
  assert.match(erreurComposition([{ name: "Maille", percent: 90, fibres: [{ name: "Polyester", percent: 100 }] }]) ?? "", /elle fait 90 %/);
});

test("fiche : une matière se lit avec son détail entre parenthèses", () => {
  assert.equal(texteMatiere({ name: "Dentelle", percent: 80 }), "80 % dentelle");
  assert.equal(texteMatiere({ name: "Maille", percent: 100, fibres: [{ name: "Polyester", percent: 50 }, { name: "Élasthanne", percent: 50 }] }), "100 % maille (50 % polyester, 50 % élasthanne)");
  assert.equal(texteMatiere({ name: "Soie", percent: 100, fibres: [] }, "\u202f"), "100\u202f% soie");
});

test("fiche : un texte « à compléter » est reconnu, un vrai texte non", () => {
  assert.ok(aCompleter("[À COMPLÉTER\u00a0: conseils d’entretien du body Aura]"));
  assert.ok(!aCompleter("Lavage à la main, à l’eau froide."));
});
