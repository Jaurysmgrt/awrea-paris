/**
 * Anniversaire d'une cliente (demande du 23/12 : « moins compliqué et plus simple, faut que ça soit
 * satisfaisant »). Un seul champ : on tape les chiffres, la date se met en forme d'elle-même puis
 * s'écrit en toutes lettres. Le jour et le mois suffisent (il sert à un mot de l'atelier, rien
 * d'autre) ; l'année reste possible pour qui la donne.
 *
 * La base garde une date entière : sans année donnée, elle porte 1904, une année bissextile (le
 * 29 février y existe) trop ancienne pour être vraie, et qui ne s'affiche jamais.
 * Règles sans stockage ni réseau, partagées par le compte, l'Atelier et les tests.
 */
export const SANS_ANNEE = 1904;

/** Le compte est réservé aux personnes d'au moins quinze ans (conditions générales d'utilisation). */
const AGE_MIN = 15;
const AGE_MAX = 110;

export interface Anniversaire {
  jour: number;
  mois: number;
  /** null : elle ne l'a pas donnée */
  annee: number | null;
}

const deux = (n: number | string) => String(n).padStart(2, "0");
const chiffres = (t: string) => t.replace(/\D/g, "");

/** « 1998-09-17 » (la base) → le jour, le mois et l'année si elle est connue. */
export function lireAnniversaire(iso: string | null | undefined): Anniversaire | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  if (!m) return null;
  const annee = Number(m[1]);
  return { jour: Number(m[3]), mois: Number(m[2]), annee: annee === SANS_ANNEE ? null : annee };
}

/** Date gardée dans la base. */
export const isoAnniversaire = (a: Anniversaire): string => `${a.annee ?? SANS_ANNEE}-${deux(a.mois)}-${deux(a.jour)}`;

/** « 17 septembre », « 1er mars 1998 » ; vide sans date. */
export function anniversaireEnMots(a: Anniversaire | null): string {
  if (!a) return "";
  const texte = new Date(Date.UTC(a.annee ?? SANS_ANNEE, a.mois - 1, a.jour)).toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...(a.annee ? { year: "numeric" as const } : {}), timeZone: "UTC" });
  return texte.replace(/^1(?=\s)/, "1er");
}

// ------------------------------------------------------------------ le champ

/** Les chiffres, avec leurs barres : la première se pose dès que le jour est complet. */
const poser = (d: string) => `${d.slice(0, 2)}${d.length >= 2 ? " / " : ""}${d.slice(2, 4)}${d.length > 4 ? ` / ${d.slice(4, 8)}` : ""}`;

/** Ce que le champ montre pour une date déjà gardée : « 17 / 09 » ou « 17 / 09 / 1998 ». */
export const texteAnniversaire = (a: Anniversaire | null): string => (a ? poser(`${deux(a.jour)}${deux(a.mois)}${a.annee ?? ""}`) : "");

/**
 * La frappe, mise en forme (`avant` : ce que montrait le champ). Les barres se posent seules ; un chiffre
 * qui ne peut pas commencer un jour (4 à 9) ou un mois (2 à 9) prend son zéro, comme un chiffre suivi
 * d'une barre ; effacer une barre efface le chiffre qui la précède. Une date entière collée, ou remplie
 * par le navigateur (1998-09-17, 17/9/1998), est reconnue.
 */
export function saisirAnniversaire(brut: string, avant = ""): string {
  const iso = /^\s*(\d{4})\D(\d{1,2})\D(\d{1,2})\s*$/.exec(brut);
  if (iso) return poser(deux(iso[3]) + deux(iso[2]) + iso[1]);
  const collee = avant && brut.includes(" / ") ? null : /^\s*(\d{1,2})\s*[/.\- ]\s*(\d{1,2})\s*[/.\- ]\s*(\d{4})\s*$/.exec(brut);
  if (collee) return poser(deux(collee[1]) + deux(collee[2]) + collee[3]);
  let d = chiffres(brut);
  if (/^[4-9]$/.test(d)) return poser(deux(d));
  if (brut.length < avant.length) return poser(d === chiffres(avant) ? d.slice(0, -1) : d);
  const barre = /\d\s*[/.\- ]\s*$/.test(brut);
  if (d.length === 1 && barre) d = deux(d);
  if (d.length === 3 && (barre || /[2-9]$/.test(d))) d = d.slice(0, 2) + deux(d[2]);
  return poser(d.slice(0, 8));
}

/** Place du curseur après le n-ième chiffre : une correction au milieu du champ garde sa place. */
export function placeDuChiffre(texte: string, n: number): number {
  let vus = 0;
  for (let i = 0; i < texte.length && n; i++) if (/\d/.test(texte[i]) && ++vus === n) return i + 1;
  return n ? texte.length : 0;
}

/** En quittant le champ : « 17 / 1 » devient « 17 / 01 », une année en deux chiffres s'écrit en entier. */
export function completerSaisie(texte: string, maintenant: Date): string {
  const d = chiffres(texte);
  if (d.length === 3 && d[2] !== "0") return poser(d.slice(0, 2) + deux(d[2]));
  if (d.length !== 6) return texte;
  const recente = 2000 + Number(d.slice(4));
  return poser(d.slice(0, 4) + (recente <= maintenant.getFullYear() - AGE_MIN ? recente : recente - 100));
}

export type LectureAnniversaire = { etat: "vide" | "incomplet" | "inexistant" | "age" | "annee" } | { etat: "bon"; date: Anniversaire };

/** Ce que dit le champ : rien, une date encore incomplète, une date impossible, ou la date. */
export function lireSaisie(texte: string, maintenant: Date): LectureAnniversaire {
  const d = chiffres(texte);
  if (!d) return { etat: "vide" };
  if (d.length < 4) return { etat: "incomplet" };
  const annee = d.length === 8 ? Number(d.slice(4)) : null;
  const [jour, mois] = [Number(d.slice(0, 2)), Number(d.slice(2, 4))];
  const dernier = mois >= 1 && mois <= 12 ? new Date(Date.UTC(annee ?? SANS_ANNEE, mois, 0)).getUTCDate() : 0;
  if (jour < 1 || jour > dernier) return { etat: "inexistant" };
  if (d.length > 4 && annee === null) return { etat: "annee" };
  const age = annee === null ? AGE_MIN : maintenant.getFullYear() - annee;
  if (age < AGE_MIN) return { etat: "age" };
  return age > AGE_MAX ? { etat: "annee" } : { etat: "bon", date: { jour, mois, annee } };
}

/** Le jour en toutes lettres, montré dès que le jour et le mois existent (« 17 septembre »), même avant la fin de l'année. */
export function jourEnMots(texte: string, maintenant: Date): string {
  const lu = lireSaisie(texte.slice(0, "17 / 09".length), maintenant);
  return lu.etat === "bon" ? anniversaireEnMots(lu.date) : "";
}
