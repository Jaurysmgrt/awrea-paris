/**
 * Codes promo de l'Atelier (demande du 28/12) : réduction en pourcentage ou en euros, dates de Paris
 * comprises, achat minimum, nombre de commandes au plus, une seule fois par adresse e-mail ; les
 * utilisations se lisent dans les commandes, sans compteur à part.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bilanCode, conditionsEnMots, datesEnMots, decisionCode, etatCode, FORMAT_CODE, normaliserCode, proposerCode, reductionEnMots, refusCode, remiseDuCode, trierCodes, type CodePromo } from "@/lib/promo/regles";
import { partsPayees } from "@/lib/commerce/remboursement";
import { composeInvoice } from "@/lib/invoices/calcul";
import type { Order } from "@/lib/commerce/types";

const T0 = new Date("2026-12-28T10:00:00Z");
const code = (c: Partial<CodePromo> = {}): CodePromo => ({ code: "NOEL10", type: "pourcentage", valeur: 10, uneFois: false, creeLe: "2026-12-01T00:00:00Z", ...c });
let n = 0;
const commande = (o: { email?: string; status?: Order["status"]; code?: string; montant?: number; statut?: string; expire?: number; privilege?: boolean } = {}) =>
  ({
    id: `o-${++n}`,
    email: o.email ?? "claire@exemple.fr",
    status: o.status ?? "paid",
    total: 9000,
    lines: [],
    discount: { code: o.code ?? "NOEL10", label: "Code NOEL10, 10 %", amount: o.montant ?? 1000, promo: { taux: 10 } },
    ...(o.privilege ? { privilege: { handle: "x", title: "x", size: "M", amount: 1 } } : {}),
    ...(o.statut ? { payment: { statut: o.statut, expireLe: new Date(T0.getTime() + (o.expire ?? 30) * 60_000).toISOString(), evenements: [] } } : {}),
  }) as unknown as Order;

test("le code se lit comme on le tape : accents, espaces, tirets et minuscules ignorés", () => {
  assert.equal(normaliserCode(" noël-10 "), "NOEL10");
  assert.equal(normaliserCode("Fêtes d’hiver"), "FETESDHIVER");
  assert.ok(FORMAT_CODE.test("NOEL10"));
  for (const mauvais of ["AB", "NOËL", "A".repeat(21), "NOEL 10", "<script>"]) assert.equal(FORMAT_CODE.test(mauvais), false, mauvais);
});

test("un code généré est valable, sans signe qui se confond, et jamais déjà pris", () => {
  let graine = 7;
  const hasard = (max: number) => (graine = (graine * 1103515245 + 12345) % 2147483648) % max;
  const vus = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const c = proposerCode(hasard, vus);
    assert.ok(FORMAT_CODE.test(c), c);
    assert.match(c, /^AWREA[^OIL01S5B8Z2]{5}$/);
    assert.equal(vus.has(c), false);
    vus.add(c);
  }
});

test("la réduction : pour cent arrondi au centime, euros plafonnés pour qu'il reste toujours à payer", () => {
  assert.equal(remiseDuCode({ type: "pourcentage", valeur: 10 }, 6555), 656);
  assert.equal(remiseDuCode({ type: "montant", valeur: 2000 }, 6500), 2000);
  assert.equal(remiseDuCode({ type: "montant", valeur: 10_000 }, 6500), 6400);
  assert.equal(remiseDuCode({ type: "montant", valeur: 2000 }, 50), 0);
  assert.equal(remiseDuCode({ type: "pourcentage", valeur: 10 }, 0), 0);
});

test("actif, à venir, terminé, épuisé, arrêté : le premier et le dernier jour comptent", () => {
  const c = code({ debut: "2026-12-28", fin: "2026-12-31", limite: 3 });
  assert.equal(etatCode(c, "2026-12-27", 0), "a-venir");
  assert.equal(etatCode(c, "2026-12-28", 0), "actif");
  assert.equal(etatCode(c, "2026-12-31", 2), "actif");
  assert.equal(etatCode(c, "2027-01-01", 0), "termine");
  assert.equal(etatCode(c, "2026-12-29", 3), "epuise");
  assert.equal(etatCode({ ...c, arrete: true }, "2026-12-29", 0), "arrete");
});

test("au panier : inconnu, terminé, sous l'achat minimum ; un code à venir ne se devine pas", () => {
  const v = { jour: "2026-12-28", sousTotal: 6500, utilisations: 0 };
  assert.equal(refusCode(undefined, v), "inconnu");
  assert.equal(refusCode(code({ debut: "2027-01-02" }), v), "inconnu");
  assert.equal(refusCode(code({ fin: "2026-12-27" }), v), "fini");
  assert.equal(refusCode(code({ minimum: 10_000 }), v), "minimum");
  assert.equal(refusCode(code({ minimum: 6500 }), v), null);
});

test("une fois par cliente : l'adresse compte, alias compris ; un paiement en cours de la même cliente se referme", () => {
  const c = code({ uneFois: true });
  assert.deepEqual(decisionCode(c, [], "claire@exemple.fr", T0), { ok: true, aFermer: [] });
  assert.deepEqual(decisionCode(c, [commande()], "Claire+bis@exemple.fr", T0), { ok: false, raison: "dejaServi" });
  assert.deepEqual(decisionCode(c, [commande()], "autre@exemple.fr", T0), { ok: true, aFermer: [] });
  // une commande abandonnée ou expirée ne compte pas ; un autre code et le privilège non plus
  assert.deepEqual(decisionCode(c, [commande({ status: "pending", statut: "expire" }), commande({ status: "pending", statut: "en-attente", expire: -1 }), commande({ code: "AUTRE" }), commande({ privilege: true })], "claire@exemple.fr", T0), { ok: true, aFermer: [] });
  const ouverte = commande({ status: "pending", statut: "en-attente" });
  assert.deepEqual(decisionCode(c, [ouverte], "claire@exemple.fr", T0), { ok: true, aFermer: [ouverte] });
});

test("nombre de commandes au plus : la dernière utilisation ne part jamais deux fois", () => {
  const c = code({ limite: 1 });
  assert.deepEqual(decisionCode(c, [commande()], "autre@exemple.fr", T0), { ok: false, raison: "fini" });
  const ouverte = commande({ status: "pending", statut: "en-attente" });
  assert.deepEqual(decisionCode(c, [ouverte], "autre@exemple.fr", T0), { ok: false, raison: "occupe" });
  assert.deepEqual(decisionCode(c, [ouverte], "claire@exemple.fr", T0), { ok: true, aFermer: [ouverte] });
  // sans limite ni « une fois », rien à fermer
  assert.deepEqual(decisionCode(code(), [ouverte, commande()], "claire@exemple.fr", T0), { ok: true, aFermer: [] });
});

test("le bilan vient des commandes payées ; une commande remboursée a servi mais ne compte plus en ventes", () => {
  const b = bilanCode([commande(), commande({ email: "b@exemple.fr", montant: 500 }), commande({ status: "refunded" }), commande({ status: "pending", statut: "en-attente" }), commande({ code: "AUTRE" })], "NOEL10", T0);
  assert.deepEqual(b, { commandes: 3, ventes: 18_000, remises: 1500 });
});

test("facture et retour : le prix payé tombe juste, la réduction se partage entre les pièces", () => {
  const o = {
    ...commande({ montant: 1600 }),
    number: "AW-3001",
    createdAt: T0.toISOString(),
    lines: [
      { title: "Le top Kira", size: "S", quantity: 1, unitPrice: 9000, handle: "top-kira" },
      { title: "Le body Aura", size: "M", quantity: 1, unitPrice: 7000, handle: "body-aura" },
    ],
    shipping: { method: "Colissimo", price: 900, country: "FR" },
    total: 16_000 - 1600 + 900,
  } as unknown as Order;
  const f = composeInvoice(o, { franchise: true });
  assert.equal(f.totals.ttc, o.total);
  assert.ok(f.lines.some((l) => l.title === "Remise NOEL10" && l.unitTtc === -1600));
  assert.deepEqual(partsPayees(o, [9000, 7000]), [8100, 6300]);
});

test("les mots de l'Atelier : réduction, dates et conditions", () => {
  const j = "2026-12-28";
  assert.equal(reductionEnMots(code()), "10\u00a0%");
  assert.equal(reductionEnMots(code({ type: "montant", valeur: 2000 })), "20\u00a0€");
  assert.equal(datesEnMots({}, j), "sans date de fin");
  assert.equal(datesEnMots({ fin: j }, j), "jusqu’à ce soir");
  assert.equal(datesEnMots({ debut: "2026-12-01", fin: "2026-12-31" }, j), "jusqu’au 31 décembre");
  assert.equal(datesEnMots({ debut: "2027-01-01", fin: "2027-01-31" }, j), "du 1er janvier au 31 janvier 2027");
  assert.equal(datesEnMots({ debut: "2027-01-01" }, j), "à partir du 1er janvier 2027");
  assert.equal(conditionsEnMots(code({ fin: "2026-12-31", minimum: 10_000, limite: 50, uneFois: true }), j), "jusqu’au 31 décembre, dès 100\u00a0€ d’achat, 50 commandes au plus, une fois par cliente");
  assert.equal(conditionsEnMots(code({ fin: "2026-12-20" }), j), "terminé le 20 décembre");
  assert.equal(conditionsEnMots(code({ limite: 1, uneFois: true }), j), "sans date de fin, une seule commande en tout");
});

test("les codes actifs viennent d'abord, puis à venir, puis les autres", () => {
  const l = [
    { etat: "termine" as const, creeLe: "3" },
    { etat: "a-venir" as const, creeLe: "2" },
    { etat: "actif" as const, creeLe: "1" },
    { etat: "actif" as const, creeLe: "4" },
  ];
  assert.deepEqual(trierCodes(l).map((x) => x.creeLe), ["4", "1", "2", "3"]);
});
