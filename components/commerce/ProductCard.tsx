import Link from "@/components/ui/Link";
import type { Product } from "@/lib/commerce/types";
import { Media } from "@/components/ui/Media";
import { Price } from "@/components/ui/Price";
import { WishlistButton } from "./WishlistButton";
import { CardVideo } from "./CardVideo";

/**
 * Carte d'une pièce (refonte du 05/12, d'après la maquette PAGE PRODUIT) : la photo à angles droits,
 * la seconde image puis la vidéo au survol ; dessous, sur une ligne, le nom dans la police des
 * textes (« Le body Aura ») et le prix (« 70 € »). Rien d'autre : le délai de fabrication est
 * dit sur la fiche.
 */
export function ProductCard({ product, sizes, priority, headingLevel = 3 }: { product: Product; sizes?: string; priority?: boolean; headingLevel?: 2 | 3 }) {
  const H = `h${headingLevel}` as "h2" | "h3";
  const [first, second] = product.images;
  return (
    <article className="product-card">
      <Link href={`/boutique/${product.handle}`} className="product-card__link">
        <div className="product-card__media">
          <Media image={first} sizes={sizes} priority={priority} className="product-card__img" />
          {second ? <Media image={second} sizes={sizes} className="product-card__img product-card__img--alt" decorative hoverOnly /> : null}
          {product.video ? <CardVideo src={product.video.src} /> : null}
        </div>
        <div className="product-card__body">
          <H className="t-body product-card__title">{product.title}</H>
          <Price amount={product.price} />
        </div>
      </Link>
      <div className="product-card__wish">
        <WishlistButton handle={product.handle} title={product.title} variant="icon" />
      </div>
    </article>
  );
}

