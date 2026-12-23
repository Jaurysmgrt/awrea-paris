/**
 * Clientes de l'Atelier (lot 3) : catégories d'activité tirées des seules commandes réelles,
 * recherche sans accents (nom, ville, téléphone), anniversaires et villes en toutes lettres.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { ageDe, agesDesClientes, annonceAnniversaire, categorieActivite, compterParCategorie, filtrerClientes, joursAvantAnniversaire, lieuEnMots } from "@/lib/admin/clientes";

const maintenant = new Date("2026-11-08T10:00:00Z");
const cliente = (prenom: string, ordersCount: number, lastOrderAt: string | null) => ({ email: `${prenom.toLowerCase()}@exemple.fr`, firstName: prenom, lastName: "Durand", ordersCount, lastOrderAt });

test("catégories : nouvelle, régulière, fidèle, inactive après un an, sans commande", () => {
  assert.equal(categorieActivite(cliente("A", 0, null), maintenant), "sans-commande");
  assert.equal(categorieActivite(cliente("A", 1, "2026-10-01T00:00:00Z"), maintenant), "nouvelle");
  assert.equal(categorieActivite(cliente("A", 2, "2026-10-01T00:00:00Z"), maintenant), "reguliere");
  assert.equal(categorieActivite(cliente("A", 3, "2026-10-01T00:00:00Z"), maintenant), "reguliere");
  assert.equal(categorieActivite(cliente("A", 4, "2026-10-01T00:00:00Z"), maintenant), "fidele");
  // une fidèle sans commande depuis plus d'un an devient inactive
  assert.equal(categorieActivite(cliente("A", 6, "2025-10-01T00:00:00Z"), maintenant), "inactive");
  assert.equal(categorieActivite(cliente("A", 1, "2025-11-09T00:00:00Z"), maintenant), "nouvelle");
});

test("recherche et filtres des clientes", () => {
  const liste = [cliente("Hélène", 1, "2026-10-01T00:00:00Z"), cliente("Inès", 5, "2026-09-01T00:00:00Z"), cliente("Léa", 2, "2024-01-01T00:00:00Z")];
  assert.deepEqual(filtrerClientes(liste, { q: "helene" }, maintenant).map((c) => c.firstName), ["Hélène"]);
  assert.deepEqual(filtrerClientes(liste, { q: "durand ines" }, maintenant).map((c) => c.firstName), ["Inès"]);
  assert.deepEqual(filtrerClientes(liste, { categorie: "inactive" }, maintenant).map((c) => c.firstName), ["Léa"]);
  assert.deepEqual(filtrerClientes(liste, { categorie: "toutes" }, maintenant).length, 3);
  const n = compterParCategorie(liste, maintenant);
  assert.equal(n.nouvelle, 1);
  assert.equal(n.fidele, 1);
  assert.equal(n.inactive, 1);
  assert.equal(n.reguliere, 0);
});

test("recherche par ville, code postal ou téléphone, écrit comme on veut", () => {
  const ailleurs = { ...cliente("Léa", 1, null), telephone: "06 12 34 56 78", lieu: { ville: "Saint-Étienne", codePostal: "42000", pays: "FR" } };
  const etranger = { ...cliente("Mia", 1, null), telephone: "+33 7 00 00 00 01", lieu: null };
  const liste = [ailleurs, etranger, cliente("Inès", 1, null)];
  const trouve = (q: string) => filtrerClientes(liste, { q }, maintenant).map((c) => c.firstName);
  for (const q of ["saint-etienne", "42000", "0612345678", "06 12 34 56 78", "+33612345678", "+33 6 12"]) assert.deepEqual(trouve(q), ["Léa"], q);
  for (const q of ["0700000001", "+33 7 00 00 00 01"]) assert.deepEqual(trouve(q), ["Mia"], q);
  assert.equal(trouve("durand").length, 3);
});

test("anniversaire : jours restants au calendrier de Paris, annoncé trente jours avant", () => {
  const le = (iso: string, jour: string) => joursAvantAnniversaire(iso, new Date(jour));
  assert.equal(le("1998-09-17", "2026-09-10T10:00:00Z"), 7);
  assert.equal(le("1904-09-17", "2026-09-17T10:00:00Z"), 0, "sans année connue");
  assert.equal(le("1998-01-02", "2026-12-31T10:00:00Z"), 2, "l'année suivante");
  assert.equal(le("1998-09-17", "2026-09-16T22:30:00Z"), 0, "déjà le 17 à Paris");
  assert.equal(le("1996-02-29", "2027-02-27T10:00:00Z"), 1, "le 28 une année ordinaire");
  assert.equal(le("1996-02-29", "2028-02-27T10:00:00Z"), 2, "le 29 une année bissextile");
  assert.equal(joursAvantAnniversaire(null, maintenant), null);
  const annonce = (iso: string) => annonceAnniversaire(iso, new Date("2026-12-23T10:00:00Z"));
  assert.equal(annonce("1998-12-23"), "aujourd’hui");
  assert.equal(annonce("1998-12-24"), "demain");
  assert.equal(annonce("1998-01-22"), "dans 30 jours");
  assert.equal(annonce("1998-01-23"), null);
});

test("ville : code postal d'abord, le pays seulement hors de France", () => {
  assert.equal(lieuEnMots({ ville: "Paris", codePostal: "75002", pays: "FR" }), "75002 Paris");
  assert.equal(lieuEnMots({ ville: "Bruxelles", codePostal: "1000", pays: "BE" }), "1000 Bruxelles, BE");
});

test("âge : compté au jour près, inconnu sans année, rangé par tranche avec une moyenne", () => {
  assert.equal(ageDe("1998-11-08", maintenant), 28, "le jour même de son anniversaire");
  assert.equal(ageDe("1998-11-09", maintenant), 27, "la veille");
  assert.equal(ageDe("1904-11-08", maintenant), null, "année non donnée");
  assert.equal(ageDe(null, maintenant), null);
  const a = agesDesClientes(["2006-01-01", "2001-11-08", "1991-11-09", "1966-05-05", "1904-02-29", null], maintenant);
  assert.deepEqual([a.total, a.connus, a.moyen], [6, 4, 35]);
  assert.deepEqual(a.tranches.map((t) => t.nombre), [1, 2, 0, 0, 1]);
  assert.deepEqual(agesDesClientes([null], maintenant).moyen, null);
});
