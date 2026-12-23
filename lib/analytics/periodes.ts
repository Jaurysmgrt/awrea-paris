/**
 * Calculs des statistiques de l'Atelier, sans stockage : la plage choisie (derniers jours, une année,
 * un mois), ses totaux comparés à la plage d'avant, graduations et tracé de la courbe. Les jours
 * d'avant le premier comptage ne valent pas zéro : ils n'ont pas été mesurés, et la courbe commence
 * après eux. Une année passée se relit toujours : les compteurs ne sont jamais effacés.
 */
export const PERIODES = [7, 30, 90] as const;
/** les visites de tout le monde sont comptées depuis ce jour (mise en ligne du 23/12) */
export const DEBUT_COMPTAGE = "2026-12-23";

export const somme = (l: number[]) => l.reduce((n, v) => n + v, 0);

/** « 2026-12-23 » décalé de `n` jours (calcul en temps universel : le changement d'heure n'y fait rien). */
export function joursApres(jour: string, n: number): string {
  const [a, m, j] = jour.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j + n)).toISOString().slice(0, 10);
}

/** Les `n` jours qui finissent par `dernier`, du plus ancien au plus récent. */
export const suiteDeJours = (dernier: string, n: number) => Array.from({ length: n }, (_, i) => joursApres(dernier, i - n + 1));

/** Tous les jours d'une année (« 2026 ») ou d'un mois (« 2026-12 »). */
function joursDe(prefixe: string): string[] {
  const jours: string[] = [];
  for (let j = prefixe.length === 4 ? `${prefixe}-01-01` : `${prefixe}-01`; j.startsWith(prefixe); j = joursApres(j, 1)) jours.push(j);
  return jours;
}

export const deuxChiffres = (n: number) => String(n).padStart(2, "0");
/** Années à relire, de la plus récente à la première. */
export function anneesComptees(aujourdhui: string): number[] {
  const [premiere, derniere] = [DEBUT_COMPTAGE, aujourdhui].map((j) => Number(j.slice(0, 4)));
  return Array.from({ length: Math.max(1, derniere - premiere + 1) }, (_, i) => Math.max(derniere, premiere) - i);
}

export interface Plage {
  /** 7, 30 ou 90 derniers jours ; sinon l'année, et peut-être le mois */
  periode?: (typeof PERIODES)[number];
  annee?: number;
  mois?: number;
  /** tous les jours de la plage, ceux qui ne sont pas encore venus compris */
  jours: string[];
  /** la plage d'avant, à la même date quand celle-ci n'est pas finie */
  avant: string[];
  /** un point de la courbe par jour, ou par mois sur une année */
  pas: "jour" | "mois";
  aujourdhui: string;
}

/** La plage demandée dans l'adresse (?periode=7, ?annee=2026, ?annee=2026&mois=12) ; trente jours sinon. */
export function plageDe(q: { periode?: string; annee?: string; mois?: string }, aujourdhui: string): Plage {
  const annee = anneesComptees(aujourdhui).find((a) => String(a) === q.annee);
  if (!annee) {
    const periode = PERIODES.find((p) => String(p) === q.periode) ?? 30;
    const jours = suiteDeJours(aujourdhui, periode * 2);
    return { periode, jours: jours.slice(periode), avant: jours.slice(0, periode), pas: "jour", aujourdhui };
  }
  const mois = Number(q.mois);
  const unMois = Number.isInteger(mois) && mois >= 1 && mois <= 12 && `${annee}-${deuxChiffres(mois)}` <= aujourdhui.slice(0, 7);
  const jours = joursDe(unMois ? `${annee}-${deuxChiffres(mois)}` : String(annee));
  const precedent = joursDe(unMois ? joursApres(jours[0], -1).slice(0, 7) : String(annee - 1));
  const finie = jours.at(-1)! <= aujourdhui;
  return { annee, ...(unMois ? { mois } : {}), jours, avant: finie ? precedent : precedent.slice(0, jours.filter((j) => j <= aujourdhui).length), pas: unMois ? "jour" : "mois", aujourdhui };
}

export type Totaux = { visites: number; vues: number; paniers: number };
export type PointDeCourbe = { jour: string; valeur: number | null };

/** `series` : les nombres de `avant`, puis ceux de `jours`, dans le même ordre. */
export function resumer({ avant, jours, pas, aujourdhui }: Pick<Plage, "avant" | "jours" | "pas" | "aujourdhui">, series: Record<keyof Totaux, number[]>) {
  const tous = [...avant, ...jours];
  const n = avant.length;
  // le jour de la mise en ligne, le comptage commence à la première visite
  const premier = tous[0] > DEBUT_COMPTAGE ? 0 : tous.findIndex((_, i) => series.visites[i] + series.vues[i] + series.paniers[i] > 0);
  const total = (de: number, a: number): Totaux => ({ visites: somme(series.visites.slice(de, a)), vues: somme(series.vues.slice(de, a)), paniers: somme(series.paniers.slice(de, a)) });
  const parJour = jours.map((jour, i): PointDeCourbe => ({ jour, valeur: premier < 0 || i + n < premier || jour > aujourdhui ? null : series.visites[i + n] }));
  const parMois = () =>
    [...new Set(jours.map((j) => j.slice(0, 7)))].map((mois): PointDeCourbe => {
      const comptes = parJour.flatMap((p) => (p.jour.startsWith(mois) && p.valeur !== null ? [p.valeur] : []));
      return { jour: `${mois}-01`, valeur: comptes.length ? somme(comptes) : null };
    });
  return {
    courbe: pas === "mois" ? parMois() : parJour,
    totaux: total(n, tous.length),
    // comparée seulement si la plage d'avant a été comptée en entier
    avant: premier === 0 ? total(0, n) : null,
    /** premier jour compté, quand il tombe dans la plage regardée */
    depuis: premier > n ? tous[premier] : null,
  };
}

/** Graduations rondes, de zéro au-dessus du maximum : trois ou quatre lignes, jamais de demi-visite. */
export function graduations(max: number): number[] {
  const brut = Math.max(1, max) / 3;
  const dix = 10 ** Math.floor(Math.log10(brut));
  const pas = Math.max(1, [1, 2, 5, 10].map((m) => m * dix).find((p) => p >= brut)!);
  return Array.from({ length: Math.ceil(Math.max(1, max) / pas) + 1 }, (_, i) => i * pas);
}

/**
 * Courbe douce qui passe par chaque point sans jamais dépasser ses voisins (interpolation monotone de
 * Fritsch et Carlson) : la courbe ne montre aucun creux ni aucune bosse que les chiffres n'ont pas.
 */
export function trace(points: [number, number][]): string {
  const r = (v: number) => Math.round(v * 100) / 100;
  if (points.length < 2) return "";
  const pentes = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const m = points.map((_, i) => (i === 0 ? pentes[0] : i === points.length - 1 ? pentes[i - 1] : pentes[i - 1] * pentes[i] <= 0 ? 0 : (2 * pentes[i - 1] * pentes[i]) / (pentes[i - 1] + pentes[i])));
  return points.slice(1).reduce((d, [x, y], i) => {
    const [x0, y0] = points[i];
    const h = (x - x0) / 3;
    return `${d}C${r(x0 + h)} ${r(y0 + m[i] * h)} ${r(x - h)} ${r(y - m[i + 1] * h)} ${r(x)} ${r(y)}`;
  }, `M${r(points[0][0])} ${r(points[0][1])}`);
}
