/** Statistiques de l'Atelier (23/12) : périodes, comparaison, graduations et tracé de la courbe. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { anneesComptees, graduations, joursApres, plageDe, resumer, suiteDeJours, trace } from "@/lib/analytics/periodes";

const vide = (n: number) => Array<number>(n).fill(0);
const series = (visites: number[]) => ({ visites, vues: vide(visites.length), paniers: vide(visites.length) });

test("suite de jours : elle finit aujourd'hui, sans doublon au changement d'heure ni au nouvel an", () => {
  assert.deepEqual(suiteDeJours("2027-01-02", 4), ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  const printemps = suiteDeJours("2026-04-02", 10);
  assert.equal(new Set(printemps).size, 10);
  assert.equal(printemps[0], "2026-03-24");
  assert.equal(joursApres("2026-12-23", -7), "2026-12-16");
});

test("plage : 7, 30 ou 90 jours, trente sinon, comparés aux jours d'avant", () => {
  const sept = plageDe({ periode: "7" }, "2027-01-03");
  assert.deepEqual([sept.jours[0], sept.jours.at(-1), sept.jours.length], ["2026-12-28", "2027-01-03", 7]);
  assert.deepEqual([sept.avant[0], sept.avant.at(-1), sept.avant.length], ["2026-12-21", "2026-12-27", 7]);
  assert.equal(plageDe({}, "2027-01-03").periode, 30);
  assert.equal(plageDe({ periode: "365" }, "2027-01-03").periode, 30);
});

test("une année passée se relit toujours, en entier ou par mois", () => {
  assert.deepEqual(anneesComptees("2026-12-23"), [2026]);
  assert.deepEqual(anneesComptees("2029-03-02"), [2029, 2028, 2027, 2026]);
  const passee = plageDe({ annee: "2028" }, "2030-05-10");
  assert.deepEqual([passee.jours.length, passee.avant.length, passee.pas], [366, 365, "mois"]);
  const fevrier = plageDe({ annee: "2028", mois: "2" }, "2030-05-10");
  assert.deepEqual([fevrier.jours.length, fevrier.avant[0], fevrier.avant.at(-1), fevrier.pas], [29, "2028-01-01", "2028-01-31", "jour"]);
  // ni une année d'avant le comptage, ni un mois à venir
  assert.equal(plageDe({ annee: "2019" }, "2030-05-10").periode, 30);
  assert.equal(plageDe({ annee: "2030", mois: "11" }, "2030-05-10").mois, undefined);
});

test("une année ou un mois en cours se compare à la même date, et rien ne s'invente après aujourd'hui", () => {
  const annee = plageDe({ annee: "2028" }, "2028-02-10");
  assert.equal(annee.avant.length, 41);
  const n = annee.avant.length + annee.jours.length;
  const r = resumer(annee, { visites: Array<number>(n).fill(1).map((v, i) => (i < 41 + 41 ? v : 0)), vues: vide(n), paniers: vide(n) });
  assert.deepEqual(r.courbe.map((p) => p.valeur), [31, 10, ...Array<null>(10).fill(null)]);
  assert.deepEqual([r.totaux.visites, r.avant?.visites], [41, 41]);
});

test("les jours d'avant le premier comptage ne valent pas zéro, et rien ne se compare à eux", () => {
  const plage = plageDe({ periode: "7" }, "2026-12-28");
  const debut = resumer(plage, series([...vide(9), 4, 0, 6, 2, 1]));
  assert.deepEqual(debut.courbe.map((p) => p.valeur), [null, null, 4, 0, 6, 2, 1]);
  assert.equal(debut.totaux.visites, 13);
  assert.equal(debut.depuis, "2026-12-24");
  assert.equal(debut.avant, null);
  const rien = resumer(plage, series(vide(14)));
  assert.ok(rien.courbe.every((p) => p.valeur === null));
  assert.equal(rien.avant, null);

  // plus tard, un jour sans visite vaut bien zéro
  const calme = resumer(plageDe({ periode: "7" }, "2027-06-14"), series([0, 0, 3, 0, 0, 0, 7, 0, 1, 1, 1, 1, 1, 1]));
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
