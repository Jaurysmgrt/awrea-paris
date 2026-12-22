/**
 * Couleurs d'une pièce (demande du 20/12 : « des variantes de couleur sur la fiche produit du top
 * Evina avec une pastille blanche et noire sous les tailles », puis « qu'on puisse le mettre si on
 * en a envie sur des fiches dans l'Atelier »).
 *
 * Une pièce propose ses couleurs à partir de deux (`Product.couleurs`). La première couleur garde
 * les références des tailles de base ; chaque autre couleur a ses propres références, dérivées
 * des tailles (`evina-m` devient `evina-m--noir`), pour que le panier, la commande, Stripe et
 * l'atelier sachent toujours quelle couleur confectionner. Module pur, client et serveur.
 */
import { fill } from "@/lib/edition/fill";
import type { CouleurPiece, Image, Product, Variant } from "./types";

/** Teintes qu'une pièce peut proposer (pastilles de la fiche). */
export const TEINTES = ["blanc", "noir", "ivoire", "pierre", "taupe"] as const;
export type Teinte = (typeof TEINTES)[number];

/** Nombre de couleurs au plus pour une pièce. */
export const COULEURS_MAX = TEINTES.length;

/** Noms des teintes dans l'Atelier (outil privé, en français). */
export const NOM_TEINTE: Record<Teinte, string> = {
  blanc: "Blanc",
  noir: "Noir",
  ivoire: "Ivoire",
  pierre: "Pierre",
  taupe: "Taupe",
};

const CODE: Record<Teinte, string> = { blanc: "BLA", noir: "NOI", ivoire: "IVO", pierre: "PIE", taupe: "TAU" };

export const estTeinte = (x: unknown): x is Teinte => typeof x === "string" && (TEINTES as readonly string[]).includes(x);

/** Couleurs proposées par la pièce : aucune tant qu'il n'y en a pas au moins deux. */
export function couleursDe(p: Pick<Product, "couleurs">): CouleurPiece[] {
  const vues = new Set<Teinte>();
  const liste = (p.couleurs ?? []).filter((c) => estTeinte(c.teinte) && !vues.has(c.teinte) && vues.add(c.teinte));
  return liste.length >= 2 ? liste : [];
}

/** Les tailles de la pièce dans une couleur : références de base pour la première couleur. */
export function variantesCouleur(p: Pick<Product, "variants" | "couleurs">, teinte: Teinte | null | undefined): Variant[] {
  const couleurs = couleursDe(p);
  const i = teinte ? couleurs.findIndex((c) => c.teinte === teinte) : -1;
  if (i <= 0) return p.variants;
  return p.variants.map((v) => ({ ...v, id: `${v.id}--${teinte}`, sku: `${v.sku}-${CODE[teinte!]}` }));
}

/** Retrouve la pièce, la taille et la couleur d'une référence du panier. */
export function trouverVariante<P extends Pick<Product, "variants" | "couleurs">>(products: P[], id: string): { p: P; v: Variant; couleur?: Teinte } | null {
  for (const p of products) {
    const couleurs = couleursDe(p);
    const base = p.variants.find((x) => x.id === id);
    if (base) return { p, v: base, couleur: couleurs[0]?.teinte };
    for (const c of couleurs.slice(1)) {
      const v = variantesCouleur(p, c.teinte).find((x) => x.id === id);
      if (v) return { p, v, couleur: c.teinte };
    }
  }
  return null;
}

/**
 * Photos de la pièce dans une couleur : celles de la couleur d'abord, puis celles qui ne sont
 * rangées dans aucune couleur (détails, dos) ; toutes les photos si la couleur n'en a aucune.
 */
export function imagesCouleur(p: Pick<Product, "images" | "couleurs">, teinte: Teinte | null | undefined): Image[] {
  const couleurs = couleursDe(p);
  const c = couleurs.find((x) => x.teinte === teinte);
  if (!c) return p.images;
  const rangees = new Set(couleurs.flatMap((x) => x.photos));
  const siennes = p.images.filter((im) => c.photos.includes(im.src));
  const libres = p.images.filter((im) => !rangees.has(im.src));
  return siennes.length ? [...siennes, ...libres] : p.images;
}

/** Textes des couleurs (document « catalogue », rubrique `couleurs`). */
export interface CouleursTexts {
  ligne: string;
  noms: Record<Teinte, string>;
}

/** « M » ou, pour une pièce en couleurs, « M · Noir » (modèle `couleurs.ligne`). */
export function tailleEtCouleur(taille: string, teinte: Teinte | null | undefined, t: CouleursTexts | null | undefined): string {
  return teinte && t?.noms?.[teinte] ? fill(t.ligne, { taille, couleur: t.noms[teinte] }) : taille;
}

/** Même chose pour l'Atelier et ses alertes, en français. */
export const tailleEtCouleurFr = (taille: string, teinte?: Teinte | null) => (teinte ? `${taille} · ${NOM_TEINTE[teinte]}` : taille);

/** Dans une phrase en français : « le top Evina en taille M, en noir ». */
export const enTaille = (titre: string, taille: string, teinte?: Teinte | null) => `${titre} en taille ${taille}${teinte ? `, en ${NOM_TEINTE[teinte].toLowerCase()}` : ""}`;

/**
 * Taille d'un certificat, enregistrée en français avec sa couleur (« M · Noir »), dans la langue de
 * la page (« M · Black ») ; une taille sans couleur, ou une couleur inconnue, reste telle quelle.
 */
export function tailleDuCertificat(enregistree: string, t: CouleursTexts | null | undefined): string {
  const [taille, nom, ...reste] = enregistree.split(" · ");
  const teinte = nom && !reste.length ? TEINTES.find((x) => NOM_TEINTE[x] === nom) : undefined;
  return teinte && t?.noms?.[teinte] ? tailleEtCouleur(taille, teinte, t) : enregistree;
}
