/**
 * Textes d'une fiche, remis au propre à la lecture : espaces en double, apostrophes, espaces
 * insécables, et les fautes relevées dans les fiches le 22/12 (corrigées avec l'accord de la
 * créatrice). Rien n'est réécrit dans la base : le texte tapé dans l'Atelier y reste tel quel, et sa
 * forme corrigée s'affiche partout (fiche, Atelier, recherche, flux, llms.txt, certificats).
 *
 * Les fautes sont des bouts de phrase exacts : aucune autre formulation n'est touchée. Une faute
 * nouvelle se corrige dans l'Atelier, pas ici.
 *
 * Module pur : tests/unit/textes-propres.test.ts.
 */
import { fixTypography, NBSP } from "@/lib/writing/rules";
import type { Product } from "./types";

const FAUTES: [RegExp, string][] = [
  [/Un pièce(?!\p{L})/gu, "Une pièce"],
  [/froncées a la(?!\p{L})/gu, "froncées à la"],
  [/tenue de soirée chic et intemporel(?!\p{L})/gu, "tenue de soirée chic et intemporelle"],
  [/trois-quart(?!\p{L})/gu, "trois-quarts"],
  [/Fente milieu dos fermé(?!\p{L})/gu, "Fente milieu dos fermée"],
  [/Maille stretching(?!\p{L})/gu, "Maille stretch"],
];

/** Un texte de la fiche, au propre. */
export function textePropre(texte: string): string {
  const simple = texte.replace(/[ \t]{2,}/g, " ").replace(/(\d)[ \t]*%/g, `$1${NBSP}%`).trim();
  return FAUTES.reduce((t, [faute, juste]) => t.replace(faute, juste), fixTypography(simple));
}

// une fiche ancienne peut manquer d'une rubrique : jamais une erreur ici, toute la boutique en dépend
const texte = <T>(v: T): T => (typeof v === "string" ? (textePropre(v) as T) : v);
const liste = <T>(v: T[]): T[] => (Array.isArray(v) ? v.map(texte) : v);

/** Une pièce dont tous les textes de la fiche sont au propre ; prix, tailles, photos et nom inchangés. */
export function fichePropre<P extends Product>(p: P): P {
  return {
    ...p,
    tagline: texte(p.tagline),
    description: liste(p.description),
    details: liste(p.details),
    materials: Array.isArray(p.materials)
      ? p.materials.map((m) => ({ ...m, name: texte(m.name), ...(m.fibres ? { fibres: m.fibres.map((f) => ({ ...f, name: texte(f.name) })) } : {}) }))
      : p.materials,
    ...(p.lining !== undefined ? { lining: texte(p.lining) } : {}),
    care: liste(p.care),
    fit: texte(p.fit),
    model: texte(p.model),
    seo: p.seo ? { title: texte(p.seo.title), description: texte(p.seo.description) } : p.seo,
  };
}
