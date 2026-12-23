/**
 * Tailles habituelles du compte, côté navigateur (23/12). « Mes tailles » promet qu'elles sont déjà
 * choisies sur chaque pièce : le compte n'est lu que pour une cliente connectée (indice non sensible
 * `awrea_signed_in`), une seule fois pour toutes les pièces d'une page.
 */
import type { Sizes } from "@/lib/customers/types";
import type { Product, Variant } from "./types";

const FRAICHEUR_MS = 60_000;
let lecture: { le: number; tailles: Promise<Sizes | null> } | null = null;

const connectee = () => typeof document !== "undefined" && /(?:^|; )awrea_signed_in=1/.test(document.cookie);

/** Rubrique de « Mes tailles » dont dépend cette pièce (aucune pour un accessoire). */
export const rubriqueTaille = (p: Pick<Product, "category">): "robe" | "haut" | "bas" | null =>
  p.category === "robe" ? "robe" : p.category === "jupe" ? "bas" : p.category === "accessoire" ? null : "haut";

/** Tailles et mesures enregistrées ; `null` sans compte ouvert, ou si le compte ne répond pas. */
export function taillesDuCompte(): Promise<Sizes | null> {
  if (!connectee()) return Promise.resolve(null);
  if (!lecture || Date.now() - lecture.le > FRAICHEUR_MS) {
    const tailles = fetch("/api/account", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { user?: unknown; profile?: { sizes?: Sizes } | null }) => (j.user ? (j.profile?.sizes ?? {}) : null))
      .catch(() => {
        lecture = null;
        return null;
      });
    lecture = { le: Date.now(), tailles };
  }
  return lecture.tailles;
}

/** À appeler quand les tailles changent, ou quand on entre dans son compte ou qu'on en sort. */
export function oublierTaillesDuCompte() {
  lecture = null;
}

/** La taille habituelle de la cliente pour cette pièce, si la pièce se fait dans cette taille. */
export async function tailleDuCompte(product: Pick<Product, "category" | "variants">): Promise<Variant | null> {
  const rubrique = rubriqueTaille(product);
  const taille = rubrique ? (await taillesDuCompte())?.[rubrique] : undefined;
  return (taille && product.variants.find((v) => v.size === taille)) || null;
}
