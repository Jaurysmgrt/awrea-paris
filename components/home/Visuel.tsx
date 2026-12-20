import type { Image } from "@/lib/commerce/types";
import { Media } from "@/components/ui/Media";
import styles from "./editorial.module.css";

/**
 * Grande photo d'une page de la Maison, avec sa légende discrète : un crédit s'il y en a un (plus
 * de mention « visuel provisoire » depuis le 19/12). Les grandes photos restent droites.
 */
export function Visuel({
  image,
  sizes,
  ratio = "portrait",
  priority,
  legende,
  className,
}: {
  image: Image;
  sizes: string;
  ratio?: "portrait" | "tall" | "look" | "landscape" | "wide";
  priority?: boolean;
  legende?: string;
  className?: string;
}) {
  return (
    <figure className={`${styles.visuel} ${className ?? ""}`}>
      <Media image={image} ratio={ratio} sizes={sizes} priority={priority} />
      {legende ? (
        <figcaption className={styles.legende}>
          <span className="t-note">{legende}</span>
        </figcaption>
      ) : null}
    </figure>
  );
}
