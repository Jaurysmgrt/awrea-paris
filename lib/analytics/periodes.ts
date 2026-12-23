/**
 * Calculs des statistiques de l'Atelier, sans stockage : la plage choisie (une semaine, un mois, une
 * année), ses totaux comparés à la plage d'avant, graduations et tracé de la courbe. Les jours
 * d'avant le premier comptage ne valent pas zéro : ils n'ont pas été mesurés, et la courbe commence
 * après eux. Une année passée se relit toujours : les compteurs ne sont jamais effacés.
 */
export const VUES = [
  { id: "semaine", label: "Semaine", maintenant: "Revenir à cette semaine" },
  { id: "mois", label: "Mois", maintenant: "Revenir à ce mois-ci" },
  { id: "annee", label: "Année", maintenant: "Revenir à cette année" },
] as const;
export type Vue = (typeof VUES)[number]["id"];
/** les visites de tout le monde sont comptées depuis ce jour (mise en ligne du 23/12) */
export const DEBUT_COMPTAGE = "2026-12-23";
/** on remonte jusqu'au début de cette année-là : les ventes d'avant s'y lisent aussi */
const PREMIER_JOUR = `${DEBUT_COMPTAGE.slice(0, 4)}-01-01`;

/** Un jour en français (« 1er janvier 2027 », « déc. ») : les jours sont déjà ceux de Paris. */
export const dateDe = (jour: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...options }).format(new Date(`${jour}T12:00:00Z`)).replace(/^1(?=\s)/, "1er");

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

/** Années à relire, de la plus récente à la première. */
export function anneesComptees(aujourdhui: string): number[] {
  const [premiere, derniere] = [PREMIER_JOUR, aujourdhui].map((j) => Number(j.slice(0, 4)));
  return Array.from({ length: Math.max(1, derniere - premiere + 1) }, (_, i) => Math.max(derniere, premiere) - i);
}

/** Premiers jours des mois à relire dans l'année de `jour`. */
export const moisDe = (jour: string, aujourdhui: string) => Array.from({ length: 12 }, (_, i) => `${jour.slice(0, 4)}-${String(i + 1).padStart(2, "0")}-01`).filter((j) => j <= aujourdhui);

export interface Plage {
  /** tous les jours de la plage, ceux qui ne sont pas encore venus compris */
  jours: string[];
  /** la plage d'avant, à la même date quand celle-ci n'est pas finie */
  avant: string[];
  /** un point de la courbe par jour, ou par mois sur une année */
  pas: "jour" | "mois";
  aujourdhui: string;
}

/** Les `n` derniers jours, comparés aux `n` d'avant (Vue d'ensemble). */
export function derniersJours(n: number, aujourdhui: string): Plage {
  const jours = suiteDeJours(aujourdhui, n * 2);
  return { jours: jours.slice(n), avant: jours.slice(0, n), pas: "jour", aujourdhui };
}

/** La semaine (du lundi au dimanche), le mois ou l'année où tombe `jour`. */
function joursAutour(vue: Vue, jour: string): string[] {
  if (vue !== "semaine") return joursDe(jour.slice(0, vue === "mois" ? 7 : 4));
  const depuisLundi = (new Date(`${jour}T12:00:00Z`).getUTCDay() + 6) % 7;
  return suiteDeJours(joursApres(jour, 6 - depuisLundi), 7);
}

/** La plage de l'adresse (?vue=annee&le=2026-12-23) : celle où tombe ce jour, le mois en cours sinon. */
export function plageDe(q: { vue?: string; le?: string }, aujourdhui: string): Plage & { vue: Vue } {
  const vue = VUES.find((v) => v.id === q.vue)?.id ?? "mois";
  const demande = /^\d{4}-\d{2}-\d{2}$/.test(q.le ?? "") && !Number.isNaN(Date.parse(q.le!)) ? q.le! : aujourdhui;
  const jours = joursAutour(vue, demande > aujourdhui ? aujourdhui : demande < PREMIER_JOUR ? PREMIER_JOUR : demande);
  const precedent = joursAutour(vue, joursApres(jours[0], -1));
  const finie = jours.at(-1)! <= aujourdhui;
  return { vue, jours, avant: finie ? precedent : precedent.slice(0, jours.filter((j) => j <= aujourdhui).length), pas: vue === "annee" ? "mois" : "jour", aujourdhui };
}

/** Où mènent les deux flèches ; null au bout : rien avant la première année, rien après aujourd'hui. */
export function voisines({ jours, aujourdhui }: Pick<Plage, "jours" | "aujourdhui">) {
  const [veille, lendemain] = [joursApres(jours[0], -1), joursApres(jours.at(-1)!, 1)];
  return { avant: veille >= PREMIER_JOUR ? veille : null, apres: lendemain <= aujourdhui ? lendemain : null };
}

/** « 21 au 27 décembre 2026 », « décembre 2026 », « 2026 ». */
export function plageEnMots({ vue, jours }: { vue: Vue; jours: string[] }): string {
  const [debut, fin] = [jours[0], jours.at(-1)!];
  if (vue === "annee") return debut.slice(0, 4);
  if (vue === "mois") return dateDe(debut, { month: "long", year: "numeric" });
  const memeAnnee = debut.slice(0, 4) === fin.slice(0, 4);
  const premier = dateDe(debut, { day: "numeric", ...(debut.slice(0, 7) === fin.slice(0, 7) ? {} : { month: "long" }), ...(memeAnnee ? {} : { year: "numeric" }) });
  return `${premier === "1" ? "1er" : premier} au ${dateDe(fin, { day: "numeric", month: "long", year: "numeric" })}`;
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
