/**
 * Anniversaire du compte (23/12) : un seul champ, la frappe se met en forme, le jour et le mois
 * suffisent. L'année absente ne s'affiche jamais, et la base garde toujours une date valable.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { anniversaireEnMots, completerSaisie, isoAnniversaire, jourEnMots, lireAnniversaire, lireSaisie, placeDuChiffre, saisirAnniversaire, texteAnniversaire } from "@/lib/customers/anniversaire";

const maintenant = new Date("2026-12-23T10:00:00Z");
/** tape les touches une à une, comme au clavier (« < » : la touche d'effacement) */
const taper = (touches: string, depart = "") => [...touches].reduce((t, k) => saisirAnniversaire(k === "<" ? t.slice(0, -1) : t + k, t), depart);
const iso = (texte: string) => {
  const lu = lireSaisie(texte, maintenant);
  return lu.etat === "bon" ? isoAnniversaire(lu.date) : lu.etat;
};

test("la frappe : quatre chiffres suffisent, les barres et les zéros se posent seuls", () => {
  assert.equal(taper("1709"), "17 / 09");
  assert.equal(taper("179"), "17 / 09");
  assert.equal(taper("49"), "04 / 09");
  assert.equal(taper("1/2/"), "01 / 02");
  assert.equal(taper("17 09 1998"), "17 / 09 / 1998");
  assert.equal(taper("170919985"), "17 / 09 / 1998");
  assert.equal(taper("dix-sept"), "");
});

test("l'effacement avance toujours : une barre part avec le chiffre qui la précède", () => {
  assert.equal(taper("1709<<"), "17 / ");
  assert.equal(taper("1709<<<"), "1");
  assert.equal(taper("1709<<<<"), "");
  assert.equal(taper("4<"), "0");
  assert.equal(taper("17091998<<<<"), "17 / 09");
  // corriger le jour au milieu du champ ne dérange pas la suite
  assert.equal(saisirAnniversaire("1 / 09 / 1998", "17 / 09 / 1998"), "10 / 91 / 998");
  assert.equal(saisirAnniversaire("180 / 91 / 998", "10 / 91 / 998"), "18 / 09 / 1998");
  assert.equal(placeDuChiffre("18 / 09 / 1998", 2), 2);
  assert.equal(placeDuChiffre("18 / 09 / 1998", 3), 6);
  // tout remplacer d'un geste
  assert.equal(saisirAnniversaire("4", "17 / 09"), "04 / ");
});

test("une date collée ou remplie par le navigateur est reconnue", () => {
  assert.equal(saisirAnniversaire("1998-09-17"), "17 / 09 / 1998");
  assert.equal(saisirAnniversaire("1998-09-17", "17 / 09"), "17 / 09 / 1998");
  assert.equal(saisirAnniversaire("17/9/1998"), "17 / 09 / 1998");
  assert.equal(saisirAnniversaire("7.9.1998", "17 / 09 / 1998"), "07 / 09 / 1998");
});

test("en quittant le champ, une saisie courte se complète", () => {
  assert.equal(completerSaisie("17 / 1", maintenant), "17 / 01");
  assert.equal(completerSaisie("17 / 09 / 98", maintenant), "17 / 09 / 1998");
  assert.equal(completerSaisie("17 / 09 / 05", maintenant), "17 / 09 / 2005");
  assert.equal(completerSaisie("17 / 09", maintenant), "17 / 09");
});

test("ce que dit le champ : la date, avec ou sans année, ou ce qui manque", () => {
  assert.equal(iso("17 / 09"), "1904-09-17");
  assert.equal(iso("17 / 09 / 1998"), "1998-09-17");
  assert.equal(iso("29 / 02"), "1904-02-29");
  assert.equal(iso("29 / 02 / 1999"), "inexistant");
  assert.equal(iso("31 / 04"), "inexistant");
  assert.equal(iso("00 / 00"), "inexistant");
  assert.equal(iso("17 / 13"), "inexistant");
  assert.equal(iso(""), "vide");
  assert.equal(iso("17 / "), "incomplet");
  assert.equal(iso("17 / 09 / 199"), "annee");
  assert.equal(iso("17 / 09 / 1904"), "annee");
  assert.equal(iso("17 / 09 / 2015"), "age");
});

test("en toutes lettres, et jamais l'année de convention", () => {
  assert.equal(jourEnMots("17 / 09", maintenant), "17 septembre");
  assert.equal(jourEnMots("17 / 09 / 19", maintenant), "17 septembre");
  assert.equal(jourEnMots("01 / 03", maintenant), "1er mars");
  assert.equal(jourEnMots("31 / 02", maintenant), "");
  assert.equal(jourEnMots("17 / ", maintenant), "");
  assert.equal(anniversaireEnMots(lireAnniversaire("1998-09-17")), "17 septembre 1998");
  assert.equal(anniversaireEnMots(lireAnniversaire("1904-09-17")), "17 septembre");
  assert.equal(anniversaireEnMots(lireAnniversaire(null)), "");
  assert.equal(texteAnniversaire(lireAnniversaire("1904-09-17")), "17 / 09");
  assert.equal(texteAnniversaire(lireAnniversaire("1998-09-17")), "17 / 09 / 1998");
  assert.equal(texteAnniversaire(null), "");
});
