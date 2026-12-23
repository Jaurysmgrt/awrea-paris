/**
 * Textes d'une fiche, remis au propre à la lecture : espaces en double, apostrophes, espaces
 * insécables, et les fautes relevées dans les fiches le 22/12 (corrigées avec l'accord de la
 * créatrice : « Oui », puis « Oui corrige le titre de Kira et les petites choses »), et les mots que
 * la Maison évite (« sublimer », « d'exception »), remplacés le 23/12 (« Vas-y change »). Rien n'est
 * réécrit dans la base : le texte tapé dans l'Atelier y reste tel quel, et sa forme corrigée s'affiche partout (fiche, Atelier, recherche, flux, llms.txt, certificats).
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
  // les petites choses : ponctuation, majuscules, pluriels, points oubliés à la fin d'un texte
  [/stretch alliant fluidité et sophistication(?!\p{L})/gu, "stretch à la fois fluide et sophistiquée"],
  [/boutons pressions(?!\p{L})/gu, "boutons-pression"],
  [/bouton doré, Fermeture(?!\p{L})/gu, "bouton doré, fermeture"],
  [/Découpes dentelles(?!\p{L})/gu, "Découpes de dentelle"],
  [/sans manches, Pour choisir/gu, "sans manches. Pour choisir"],
  [/au milieu devant épouse/gu, "au milieu devant, épouse"],
  [/% Elasthanne(?!\p{L})/gu, "% élasthanne"],
  [/(?<=\. )Finitions fines et détaillées$/gu, "Finitions fines et détaillées."],
  [/(?<=tenue de soirée )chic et intemporelle$/gu, "chic et intemporelle."],
  // textes pour Google : titres et descriptions
  [/KIRA – Top de soirée élégant haut de gamme ?\|/gu, "KIRA, top de soirée élégant |"],
  [/maille stretch – Élégance haut de gamme/gu, "maille stretch, élégance haut de gamme"],
  [/la simplicité l’élégance haut de gamme ?\|/gu, "la simplicité, l’élégance haut de gamme |"],
  [/manches trois quart(?!\p{L})/gu, "manches trois-quarts"],
  [/taille froncée, Créé sur demande/gu, "taille froncée. Créé sur demande"],
  [/Créé sur demande par des ateliers et artisans français$/gu, "Créé sur demande par des ateliers et artisans français."],
  // les mots que la Maison évite, remplacés par ce que la pièce fait vraiment (23/12)
  [/à ce body d’exception(?!\p{L})/gu, "à ce body drapé"],
  [/jupe ajustée, sublimée par des fronces au milieu devant(?!\p{L})/gu, "jupe ajustée, froncée au milieu devant"],
  [/Pensée pour sublimer la silhouette(?!\p{L})/gu, "Pensée pour dessiner la silhouette"],
  [/tombé élégant en font une pièce d’exception(?!\p{L})/gu, "tombé élégant en font une pièce à part"],
  [/coupe asymétrique audacieuse sublimée par(?!\p{L})/gu, "coupe asymétrique audacieuse, adoucie par"],
  [/ce top étole sublime la silhouette(?!\p{L})/gu, "ce top étole souligne la silhouette"],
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
