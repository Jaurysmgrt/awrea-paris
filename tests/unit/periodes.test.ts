/** Statistiques de l'Atelier (23/12) : périodes, comparaison, graduations et tracé de la courbe. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { anneesComptees, derniersJours, graduations, joursApres, moisDe, plageDe, plageEnMots, resumer, suiteDeJours, trace, voisines } from "@/lib/analytics/periodes";

const vide = (n: number) => Array<number>(n).fill(0);
const series = (visites: number[]) => ({ visites, vues: vide(visites.length), paniers: vide(visites.length) });

test("suite de jours : elle finit aujourd'hui, sans doublon au changement d'heure ni au nouvel an", () => {
  assert.deepEqual(suiteDeJours("2027-01-02", 4), ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  const printemps = suiteDeJours("2026-04-02", 10);
  assert.equal(new Set(printemps).size, 10);
  assert.equal(printemps[0], "2026-03-24");
  assert.equal(joursApres("2026-12-23", -7), "2026-12-16");
});

test("les derniers jours, comparés aux jours d'avant (Vue d'ensemble)", () => {
  const sept = derniersJours(7, "2027-01-03");
  assert.deepEqual([sept.jours[0], sept.jours.at(-1), sept.jours.length], ["2026-12-28", "2027-01-03", 7]);
  assert.deepEqual([sept.avant[0], sept.avant.at(-1), sept.avant.length], ["2026-12-21", "2026-12-27", 7]);
});

test("semaine, mois ou année où tombe le jour demandé ; le mois en cours sinon", () => {
  const defaut = plageDe({}, "2027-03-05");
  assert.deepEqual([defaut.vue, defaut.jours[0], defaut.jours.at(-1)], ["mois", "2027-03-01", "2027-03-31"]);
  // du lundi au dimanche, par-dessus le nouvel an
  const semaine = plageDe({ vue: "semaine", le: "2027-01-03" }, "2027-03-05");
  assert.deepEqual([semaine.jours[0], semaine.jours.at(-1), semaine.jours.length, semaine.pas], ["2026-12-28", "2027-01-03", 7, "jour"]);
  assert.deepEqual([semaine.avant[0], semaine.avant.length], ["2026-12-21", 7]);
  // une adresse abîmée, un jour à venir, un jour d'avant la première année
  for (const le of ["2027-13-45", "hier", "2099-01-01"]) assert.equal(plageDe({ vue: "mois", le }, "2027-03-05").jours[0], "2027-03-01", le);
  assert.equal(plageDe({ vue: "annee", le: "2019-05-01" }, "2027-03-05").jours[0], "2026-01-01");
  assert.equal(plageDe({ vue: "siecle" }, "2027-03-05").vue, "mois");
});

test("une année passée se relit toujours, en entier ou par mois", () => {
  assert.deepEqual(anneesComptees("2026-12-23"), [2026]);
  assert.deepEqual(anneesComptees("2029-03-02"), [2029, 2028, 2027, 2026]);
  assert.deepEqual(moisDe("2029-03-02", "2029-03-02"), ["2029-01-01", "2029-02-01", "2029-03-01"]);
  assert.equal(moisDe("2028-06-01", "2029-03-02").length, 12);
  const passee = plageDe({ vue: "annee", le: "2028-07-14" }, "2030-05-10");
  assert.deepEqual([passee.jours.length, passee.avant.length, passee.pas], [366, 365, "mois"]);
  const fevrier = plageDe({ vue: "mois", le: "2028-02-10" }, "2030-05-10");
  assert.deepEqual([fevrier.jours.length, fevrier.avant[0], fevrier.avant.at(-1), fevrier.pas], [29, "2028-01-01", "2028-01-31", "jour"]);
});

test("les flèches vont d'une plage à l'autre et s'arrêtent aux deux bouts", () => {
  const de = (vue: string, le: string, aujourdhui = "2027-03-05") => voisines(plageDe({ vue, le }, aujourdhui));
  assert.deepEqual(de("mois", "2027-01-15"), { avant: "2026-12-31", apres: "2027-02-01" });
  assert.deepEqual(de("mois", "2027-03-05"), { avant: "2027-02-28", apres: null });
  assert.deepEqual(de("mois", "2026-01-20"), { avant: null, apres: "2026-02-01" });
  assert.deepEqual(de("annee", "2027-03-05"), { avant: "2026-12-31", apres: null });
  assert.deepEqual(de("annee", "2026-12-23", "2026-12-23"), { avant: null, apres: null });
  // une semaine finie dimanche ouvre sur la suivante, dès le lundi
  assert.deepEqual(de("semaine", "2027-02-28", "2027-03-01"), { avant: "2027-02-21", apres: "2027-03-01" });
});

test("la plage s'écrit en toutes lettres", () => {
  const mots = (vue: string, le: string) => plageEnMots(plageDe({ vue, le }, "2028-06-10"));
  assert.equal(mots("annee", "2027-02-01"), "2027");
  assert.equal(mots("mois", "2026-12-23"), "décembre 2026");
  assert.equal(mots("semaine", "2026-12-23"), "21 au 27 décembre 2026");
  assert.equal(mots("semaine", "2027-06-02"), "31 mai au 6 juin 2027");
  assert.equal(mots("semaine", "2027-02-03"), "1er au 7 février 2027");
  assert.equal(mots("semaine", "2027-01-01"), "28 décembre 2026 au 3 janvier 2027");
});

test("une année ou un mois en cours se compare à la même date, et rien ne s'invente après aujourd'hui", () => {
  const annee = plageDe({ vue: "annee" }, "2028-02-10");
  assert.equal(annee.avant.length, 41);
  const n = annee.avant.length + annee.jours.length;
  const r = resumer(annee, { visites: Array<number>(n).fill(1).map((v, i) => (i < 41 + 41 ? v : 0)), vues: vide(n), paniers: vide(n) });
  assert.deepEqual(r.courbe.map((p) => p.valeur), [31, 10, ...Array<null>(10).fill(null)]);
  assert.deepEqual([r.totaux.visites, r.avant?.visites], [41, 41]);
});

test("les jours d'avant le premier comptage ne valent pas zéro, et rien ne se compare à eux", () => {
  const plage = derniersJours(7, "2026-12-28");
  const debut = resumer(plage, series([...vide(9), 4, 0, 6, 2, 1]));
  assert.deepEqual(debut.courbe.map((p) => p.valeur), [null, null, 4, 0, 6, 2, 1]);
  assert.equal(debut.totaux.visites, 13);
  assert.equal(debut.depuis, "2026-12-24");
  assert.equal(debut.avant, null);
  const rien = resumer(plage, series(vide(14)));
  assert.ok(rien.courbe.every((p) => p.valeur === null));
  assert.equal(rien.avant, null);

  // plus tard, un jour sans visite vaut bien zéro
  const calme = resumer(derniersJours(7, "2027-06-14"), series([0, 0, 3, 0, 0, 0, 7, 0, 1, 1, 1, 1, 1, 1]));
  assert.equal(calme.avant?.visites, 10);
  assert.equal(calme.courbe[0].valeur, 0);
  assert.equal(calme.depuis, null);
});

test("graduations rondes, de zéro au-dessus du maximum", () => {
  assert.deepEqual(graduations(0), [0, 1]);
  assert.deepEqual(graduations(1), [0, 1]);
  assert.deepEqual(graduations(3), [0, 1, 2, 3]);
  assert.deepEqual(graduations(12), [0, 5, 10, 15]);
  assert.deepEqual(graduations(140), [0, 50, 100, 150]);
  for (const max of [2, 7, 19, 33, 61, 99, 240, 1999]) {
    const g = graduations(max);
    assert.ok(g.at(-1)! >= max && g.length <= 5, `${max} : ${g}`);
    assert.ok(g.every(Number.isInteger));
  }
});

test("la courbe passe par chaque point et ne dépasse jamais ses voisins", () => {
  const points: [number, number][] = [[0, 80], [10, 20], [20, 20], [30, 60], [40, 0]];
  const d = trace(points);
  assert.ok(d.startsWith("M0 80C"));
  let depart = points[0];
  for (const [i, m] of [...d.matchAll(/C([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+)/g)].entries()) {
    const [, y1, , y2, x, y] = m.slice(1).map(Number);
    assert.deepEqual([x, y], points[i + 1]);
    const [bas, haut] = [Math.min(depart[1], y), Math.max(depart[1], y)];
    for (const c of [y1, y2]) assert.ok(c >= bas - 0.01 && c <= haut + 0.01, `${c} hors de ${bas}, ${haut}`);
    depart = [x, y];
  }
  assert.equal(trace([[0, 5]]), "");
});
