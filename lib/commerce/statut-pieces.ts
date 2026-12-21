/**
 * Statut d'une pièce dans l'Atelier (refonte du 07/11) : en ligne, brouillon
 * ou archivée. Une pièce en brouillon ou archivée n'apparaît jamais sur le site public. Module pur,
 * partagé par le catalogue de l'Atelier (lib/commerce/atelier-catalogue.ts) et les tests unitaires.
 */

export type StatutPiece = "en-ligne" | "brouillon" | "archivee";

export const STATUTS: readonly StatutPiece[] = ["en-ligne", "brouillon", "archivee"];

export const LIBELLE_STATUT: Record<StatutPiece, string> = {
  "en-ligne": "En ligne",
  brouillon: "Brouillon",
  archivee: "Archivée",
};

/**
 * Adresse d'une copie : « robe-odessa » → « robe-odessa-copie », puis « robe-odessa-copie-2 »… sans
 * jamais reprendre une adresse prise (en ligne, brouillon ou archivée).
 */
export function adresseDeCopie(handle: string, prises: Iterable<string>): string {
  const deja = new Set(prises);
  const base = `${handle.replace(/-copie(?:-\d+)?$/, "")}-copie`.slice(0, 110);
  if (!deja.has(base)) return base;
  for (let n = 2; n < 1000; n++) if (!deja.has(`${base}-${n}`)) return `${base}-${n}`;
  throw new Error("Trop de copies de cette pièce.");
}

/** Nom d'une copie : « La robe Odessa » → « La robe Odessa (copie) ». */
export const nomDeCopie = (title: string) => `${title.replace(/\s*\(copie(?: \d+)?\)$/, "")} (copie)`;

/** Texte saisi dans l'Atelier (paragraphes séparés par une ligne vide) → paragraphes. */
export const paragraphes = (texte: string): string[] =>
  texte
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
    .filter(Boolean);

/**
 * Liste saisie dans l'Atelier, une entrée par ligne (détails, conseils d'entretien) → entrées. Un
 * tiret, une puce ou un astérisque tapé en tête de ligne est retiré : la fiche fait la liste.
 */
export const lignes = (texte: string): string[] =>
  texte
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-–—•*·]+\s*/, "").trim())
    .filter(Boolean);

/** Texte encore à remplir par la Maison (« [À COMPLÉTER : …] ») : l'Atelier le montre vide. */
export const aCompleter = (texte: string) => /^\s*\[À COMPLÉTER/i.test(texte);

/** Rubriques de la fiche : 12 détails et 10 conseils d'entretien au plus, 8 matières au plus, chacune détaillée en 6 fibres au plus. */
export const FICHE_MAX = { details: 12, care: 10, materials: 8, fibres: 6, ligne: 200 } as const;

type Part = { name: string; percent: number };
/** une matière : son nom, l'ancienne part que l'on ne montre plus, et ses fibres */
type Matiere = { name: string; percent?: number; fibres?: readonly Part[] };
const pourcentEntier = (p: Part) => Number.isInteger(p.percent) && p.percent >= 1 && p.percent <= 100;
const enDouble = (l: readonly { name: string }[]) => new Set(l.map((x) => x.name.trim().toLocaleLowerCase("fr"))).size !== l.length;
const totalDe = (l: readonly Part[]) => l.reduce((s, x) => s + x.percent, 0);

/**
 * Composition d'une pièce : chaque matière une fois, nommée, sans pourcentage depuis le 21/12
 * (« enlève le pourcentage des matières mais pas des fibres »). Une matière peut être détaillée
 * (demande du 20/12 : de la maille faite de 50 % polyester et 50 % élasthanne) : chaque fibre une
 * fois, un pourcentage entier de 1 à 100, 100 % au total. Renvoie la phrase à montrer à la
 * créatrice, ou null quand la composition est juste. Une composition vide est admise : la fiche
 * dit alors qu'elle est à compléter.
 */
export function erreurComposition(materials: readonly Matiere[]): string | null {
  if (!materials.length) return null;
  if (materials.length > FICHE_MAX.materials) return `${FICHE_MAX.materials} matières au plus.`;
  if (materials.some((m) => !m.name.trim())) return "Chaque ligne de la composition a besoin du nom de sa matière.";
  if (enDouble(materials)) return "Une même matière apparaît deux fois : gardez-la sur une seule ligne.";
  for (const m of materials) {
    const fibres = m.fibres ?? [];
    if (!fibres.length) continue;
    const nom = m.name.trim().toLocaleLowerCase("fr");
    if (fibres.length > FICHE_MAX.fibres) return `Le détail de la matière « ${nom} » compte ${FICHE_MAX.fibres} fibres au plus.`;
    if (fibres.some((f) => !f.name.trim())) return `Chaque ligne du détail de la matière « ${nom} » a besoin du nom de sa fibre.`;
    if (!fibres.every(pourcentEntier)) return `Chaque fibre de la matière « ${nom} » a un pourcentage entier, de 1 à 100.`;
    if (enDouble(fibres)) return `Une même fibre apparaît deux fois dans la matière « ${nom} » : réunissez ses pourcentages sur une seule ligne.`;
    const t = totalDe(fibres);
    if (t !== 100) return `Le détail de la matière « ${nom} » doit faire 100 % au total ; il fait ${t} %.`;
  }
  return null;
}

/**
 * Une matière telle que la cliente la lit : son nom, puis ses fibres entre parenthèses quand la
 * Maison les a données, « Maille (50 % polyester, 50 % élasthanne) ». Plus de pourcentage de la
 * matière depuis le 21/12, même dans une fiche enregistrée avant. Même phrase sur la fiche, pour
 * l'assistante, les moteurs et le certificat (chacun choisit l'espace placée avant le signe pour cent).
 */
export function texteMatiere(m: Matiere, espace = " "): string {
  const nom = m.name.trim();
  const fibre = (x: Part) => `${x.percent}${espace}% ${x.name.trim().toLocaleLowerCase("fr")}`;
  return m.fibres?.length ? `${nom} (${m.fibres.map(fibre).join(", ")})` : nom;
}

/**
 * Photos d'une pièce : 8 au plus ; la première est la principale, celle des listes.
 */
export const PHOTOS_MAX = 8;

/** Bornes du prix d'une pièce, en euros. */
export const PRIX_MIN = 1;
export const PRIX_MAX = 100000;

/**
 * Textes rangés par photo (les textes alternatifs traduits, par exemple) après un changement
 * d'ordre : chaque texte suit sa photo, repérée par sa clé ; une photo nouvelle n'a pas de texte
 * (le site reprend alors le texte français).
 */
export function realignerParCle(avant: readonly string[], apres: readonly string[], textes: readonly (string | undefined)[]): string[] {
  return apres.map((cle) => {
    const i = avant.indexOf(cle);
    return i >= 0 ? (textes[i] ?? "") : "";
  });
}
