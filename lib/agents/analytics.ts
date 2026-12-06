/**
 * Mesure d'audience minimale et respectueuse : vues de fiches produit et étapes du parcours
 * (visite, ajout au panier, paiement commencé) agrégées par semaine, sans cookie ni identifiant,
 * avec l'accord de mesure d'audience. Aucun outil extérieur : de quoi suivre le taux de commande
 * dans le rapport du lundi. En démonstration, des chiffres d'exemple tant que la mesure manque ;
 * sur la boutique réelle, seulement ce qui a été mesuré (lib/config/boutique.ts).
 */
import { kv } from "@/lib/store";
import { demoAnalytics } from "@/data/demo/orders";
import { boutiqueReelle } from "@/lib/config/boutique";
import { ETAPES, type Etape } from "@/lib/analytics/mesure";

export function weekKey(d = new Date()): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const year = t.getUTCFullYear();
  const week = Math.ceil(((t.getTime() - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-S${String(week).padStart(2, "0")}`;
}

export async function recordView(handle: string) {
  const key = `views:${weekKey()}`;
  const map = (await kv.get<Record<string, number>>(key)) ?? {};
  map[handle] = (map[handle] ?? 0) + 1;
  map.__sessions = (map.__sessions ?? 0) + 1;
  await kv.set(key, map);
}

/** Compteurs gardés 13 mois, puis effacés d'eux-mêmes. */
const GARDE_SECONDES = 396 * 24 * 60 * 60;

export async function recordStep(etape: Etape, quand = new Date()) {
  await kv.incr(`parcours:${weekKey(quand)}:${etape}`, GARDE_SECONDES);
}

export async function parcoursDeLaSemaine(quand = new Date()) {
  // compteurs de la semaine, jamais par personne
  const [visites, paniers, paiements] = await Promise.all(ETAPES.map((e) => kv.peek(`parcours:${weekKey(quand)}:${e}`)));
  return { visites, paniers, paiements };
}

/** Chiffres de la semaine qui contient `quand` (le rapport du lundi lit la semaine écoulée). */
export async function getAnalytics(quand = new Date()) {
  const map = (await kv.get<Record<string, number>>(`views:${weekKey(quand)}`)) ?? {};
  const parcours = await parcoursDeLaSemaine(quand);
  const measured = Object.entries(map)
    .filter(([k]) => k !== "__sessions")
    .map(([handle, views]) => ({ handle, views }))
    .sort((a, b) => b.views - a.views);
  if (boutiqueReelle() || measured.length >= 3 || parcours.visites > 0)
    return {
      source: "mesure",
      // visites comptées à l'arrivée sur le site ; avant le 06/12, premières vues de fiches
      sessions: parcours.visites || (map.__sessions ?? 0),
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
