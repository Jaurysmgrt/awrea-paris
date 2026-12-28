import type { Image } from "@/lib/commerce/types";
import { imageAt, isAtelierMedia, isSized } from "@/lib/media";

/**
 * Image responsive. Les visuels locaux existent en 480, 960 et pleine largeur (WebP) ; une image
 * venue d'une adresse complète est servie telle quelle. Aucune mention « visuel provisoire » sous
 * les photos depuis le 19/12 (demande de la créatrice) : le repère `image.provisoire` ne sert plus
 * qu'à l'Atelier et à l'Édition, pour savoir quelles photos remplacer après les prises de vue.
 */
export function srcSet(src: string, width?: number): { src: string; srcSet: string } {
  // photo déposée dans l'Atelier : sa copie légère de 960 px pour les téléphones et les listes, la
  // grande photo (jusqu'à 2 400 px) dès qu'il faut plus de netteté
  if (isAtelierMedia(src) && width && width > 960) return { src, srcSet: `${src}?l=960 960w, ${src} ${width}w` };
  if (!isSized(src)) return { src, srcSet: "" };
  // le fichier « pleine largeur » garde la largeur de l'original (1536 px pour plusieurs pièces) :
  // annoncée telle quelle, le navigateur le prend dès qu'il en a besoin (écrans denses)
  const pleine = width && width > 960 ? width : 1200;
  return { src: imageAt(src, 1200), srcSet: `${imageAt(src, 480)} 480w, ${imageAt(src, 960)} 960w, ${imageAt(src, 1200)} ${pleine}w` };
}

type Props = {
  image: Image;
  sizes?: string;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
  ratio?: "portrait" | "tall" | "look" | "landscape" | "wide" | "auto";
  alt?: string;
  decorative?: boolean;
  /** image réservée au survol (seconde vue d'une carte) : jamais téléchargée sur écran tactile */
  hoverOnly?: boolean;
  /**
   * chargement immédiat sans priorité haute : pour les photos d'un carrousel (galerie d'une pièce),
   * qu'un chargement différé laisserait en case grise tant qu'on ne les a pas fait défiler
   */
  eager?: boolean;
  /**
   * photo déjà en cache au moment où elle entre dans la page (menu déroulant) : décodée avec le reste de
   * l'image, sans case vide un instant (28/12) ; de même pour la seconde vue d'une carte
   */
  dejaLa?: boolean;
};

const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

// ecriture-ok : requête média, sans espace avant les deux-points (une espace insécable la rendrait invalide)
export function Media({ image, sizes = "(min-width: 64rem) 50vw, 100vw", priority, className, imgClassName, ratio = "portrait", alt, decorative, hoverOnly, eager, dejaLa }: Props) {
  const { src, srcSet: set } = srcSet(image.src, image.width);
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      srcSet={set || undefined}
      sizes={set ? sizes : undefined}
      width={image.width}
      height={image.height}
      alt={decorative ? "" : (alt ?? image.alt)}
      loading={priority || eager ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding={dejaLa || hoverOnly ? "sync" : "async"}
      className={imgClassName}
      style={image.focal ? { objectPosition: `${image.focal.x}% ${image.focal.y}%` } : undefined}
    />
  );
  return (
    <div className={`media ${ratio !== "auto" ? `media--${ratio}` : ""} ${className ?? ""}`} data-survol={hoverOnly || undefined}>
      {hoverOnly ? (
        <picture>
          <source media="(hover: none)" srcSet={BLANK} />
          {img}
        </picture>
      ) : (
        img
      )}
    </div>
  );
}
