/**
 * Galerie de la fiche d'une pièce (`components/commerce/ProductGallery.tsx`) : ordre et taille des
 * cases, à part du composant pour être vérifiés seuls (tests unitaires).
 */
import type { Product } from "./types";

export type Slide =
  | { kind: "image"; key: string; img: Product["images"][number]; loupe: boolean; large: boolean }
  | { kind: "video"; key: string; loupe: false; large: boolean }
  | { kind: "loupe"; key: string; img: Product["images"][number]; loupe: true; large: boolean };

/**
 * Ordre et taille des cases de la galerie. La photo de détail (loupe) n'est ajoutée à la fin que si
 * elle n'est pas déjà une photo de la galerie ; sinon la loupe se pose sur cette photo. Sur grand
 * écran, la première photo et la loupe prennent toute la largeur, les autres vont par deux, et une
 * photo sans voisine prend toute la largeur elle aussi.
 */
export function disposer(images: Product["images"], product: Pick<Product, "detailImage" | "video">): Slide[] {
  const detail = product.detailImage;
  const dansLaGalerie = Boolean(detail && images.some((img) => img.src === detail.src));
  const slides: Slide[] = [
    ...images.map((img, i) => ({ kind: "image" as const, key: img.src + i, img, loupe: dansLaGalerie && img.src === detail!.src, large: false })),
    ...(product.video ? [{ kind: "video" as const, key: "video", loupe: false as const, large: false }] : []),
    ...(detail && !dansLaGalerie ? [{ kind: "loupe" as const, key: "loupe", img: detail, loupe: true as const, large: false }] : []),
  ];
  slides.forEach((s, i) => {
    s.large = i === 0 || s.loupe;
  });
  for (let i = 1; i < slides.length; i += 1) {
    if (slides[i].large) continue;
    // une paire : deux photos côte à côte, de la même taille
    if (slides[i + 1] && !slides[i + 1].large) i += 1;
    else slides[i].large = true;
  }
  return slides;
}
