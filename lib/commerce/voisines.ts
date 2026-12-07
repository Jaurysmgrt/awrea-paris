import type { Product } from "./types";

/**
 * Pièces proposées sous une fiche quand la Maison n'en a choisi aucune pour « compléter le look »
 * (visite du 07/12 : la fiche se terminait sans rien pour continuer) : celles de la même collection,
 * les autres familles d'abord (sous une robe, les bodys et les tops), dans l'ordre du catalogue.
 */
export function piecesVoisines(piece: Pick<Product, "handle" | "collection" | "category">, toutes: Product[], n = 3): Product[] {
  const memeCollection = toutes.filter((p) => p.handle !== piece.handle && p.collection === piece.collection);
  return [...memeCollection.filter((p) => p.category !== piece.category), ...memeCollection.filter((p) => p.category === piece.category)].slice(0, n);
}
