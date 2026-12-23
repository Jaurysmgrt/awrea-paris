/**
 * Mesure d'audience minimale et respectueuse : vues de fiches produit et étapes du parcours
 * (visite et sa provenance, ajout au panier, paiement commencé) comptées par jour, sans cookie ni
 * identifiant, pour toutes les visites (23/12). Aucun outil extérieur : de quoi suivre les visites
 * dans l'Atelier et le taux de commande dans le rapport du lundi. En démonstration, des chiffres d'exemple tant que la mesure manque ;
 * sur la boutique réelle, seulement ce qui a été mesuré (lib/config/boutique.ts).
 */
import { kv } from "@/lib/store";
import { demoAnalytics } from "@/data/demo/orders";
import { boutiqueReelle } from "@/lib/config/boutique";
import { getAllProducts } from "@/lib/commerce";
import { ETAPES, PROVENANCES, piecesSuivies, type Mesure } from "@/lib/analytics/mesure";
import { joursApres, resumer, somme, suiteDeJours, type Plage } from "@/lib/analytics/periodes";
import { parisDay } from "@/lib/appointments";

export function weekKey(d = new Date()): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const year = t.getUTCFullYear();
  const week = Math.ceil(((t.getTime() - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-S${String(week).padStart(2, "0")}`;
}

/**
 * Un compteur par jour, à l'heure de Paris, jamais effacé : la créatrice relit ses années passées
 * (23/12, « qu'on ait toujours accès même quand c'est passé »). Ce ne sont que des totaux.
 */
const cle = (jour: string, nom: string) => `jour:${jour}:${nom}`;

/** Un « plus un » par total concerné : ni identifiant, ni adresse, ni appareil. */
export async function compterMesure(mesure: Mesure, quand = new Date()) {
  const noms =
    "etape" in mesure
      ? [mesure.etape, ...("provenance" in mesure && mesure.provenance ? [`provenance:${mesure.provenance}`] : []), ...("handle" in mesure && mesure.handle ? [`panier:${mesure.handle}`] : [])]
      : ["vue", `vue:${mesure.handle}`];
  await Promise.all(noms.map((nom) => kv.next(cle(parisDay(quand).day, nom))));
}

/** Totaux de chaque nom sur une suite de jours, jour par jour. */
async function lire(jours: string[], noms: string[]): Promise<Record<string, number[]>> {
  const lus = await kv.peekAll(noms.flatMap((nom) => jours.map((j) => cle(j, nom))));
  return Object.fromEntries(noms.map((nom, i) => [nom, lus.slice(i * jours.length, (i + 1) * jours.length)]));
}

const PIECES_CONNUES = "statistiques:pieces";
/**
 * Toutes les pièces à compter, avec leur nom : celles du catalogue, et celles qui l'ont quitté depuis,
 * pour qu'une année passée reste entière. La liste se complète à chaque lecture des chiffres.
 */
async function piecesConnues() {
  const [produits, connues] = await Promise.all([getAllProducts().catch(() => []), kv.get<Record<string, string>>(PIECES_CONNUES)]);
  const pieces = piecesSuivies(connues ?? {}, produits);
  if (produits.some((p) => connues?.[p.handle] !== p.title)) await kv.set(PIECES_CONNUES, Object.fromEntries(pieces.map((p) => [p.handle, p.title])));
  return pieces;
}

/** Semaine qui contient `quand` : les totaux du jour, et les totaux par semaine d'avant le 23/12. */
async function semaine(quand: Date) {
  const { day, weekday } = parisDay(quand);
  const jours = suiteDeJours(joursApres(day, 6 - ((weekday + 6) % 7)), 7);
  const pieces = (await piecesConnues()).map((p) => p.handle);
  const [lus, anciens, vuesAnciennes] = await Promise.all([
    lire(jours, [...ETAPES, ...pieces.map((h) => `vue:${h}`)]),
    kv.peekAll(ETAPES.map((e) => `parcours:${weekKey(quand)}:${e}`)),
    kv.get<Record<string, number>>(`views:${weekKey(quand)}`),
  ]);
  const [visites, paniers, paiements] = ETAPES.map((e, i) => somme(lus[e]) + anciens[i]);
  const vues = pieces
    .map((handle) => ({ handle, views: somme(lus[`vue:${handle}`]) + (vuesAnciennes?.[handle] ?? 0) }))
    .filter((v) => v.views > 0)
    .sort((a, b) => b.views - a.views);
  return { parcours: { visites, paniers, paiements }, vues, sessions: vuesAnciennes?.__sessions ?? 0 };
}

/**
 * Statistiques de l'Atelier (23/12, « des stats avec des courbes, sur le nombre de visites, quelle
 * pièce fonctionne le mieux ») : la plage choisie, comparée à celle d'avant (lib/analytics/periodes.ts).
 */
export async function statistiques(plage: Plage) {
  const pieces = await piecesConnues();
  const [totaux, detail] = await Promise.all([
    lire([...plage.avant, ...plage.jours], ["visite", "vue", "panier"]),
    lire(plage.jours, [...pieces.flatMap(({ handle }) => [`vue:${handle}`, `panier:${handle}`]), ...PROVENANCES.map((p) => `provenance:${p}`)]),
  ]);
  return {
    ...resumer(plage, { visites: totaux.visite, vues: totaux.vue, paniers: totaux.panier }),
    pieces: pieces.map((p) => ({ ...p, vues: somme(detail[`vue:${p.handle}`]), paniers: somme(detail[`panier:${p.handle}`]) })),
    provenances: PROVENANCES.map((provenance) => ({ provenance, visites: somme(detail[`provenance:${provenance}`]) }))
      .filter((p) => p.visites > 0)
      .sort((a, b) => b.visites - a.visites),
  };
}

/** Chiffres de la semaine qui contient `quand` (le rapport du lundi lit la semaine écoulée). */
export async function getAnalytics(quand = new Date()) {
  const { parcours, vues: measured, sessions } = await semaine(quand);
  if (boutiqueReelle() || measured.length >= 3 || parcours.visites > 0)
    return {
      source: "mesure",
      // visites comptées à l'arrivée sur le site ; avant le 06/12, premières vues de fiches
      sessions: parcours.visites || sessions,
      productViews: measured,
      parcours,
      abandonedCarts: [] as typeof demoAnalytics.abandonedCarts,
      topSources: [] as typeof demoAnalytics.topSources,
    };
  return {
    source: "démonstration",
    parcours: null,
    sessions: demoAnalytics.sessions,
    productViews: demoAnalytics.productViews,
    abandonedCarts: demoAnalytics.abandonedCarts,
    topSources: demoAnalytics.topSources,
  };
}
