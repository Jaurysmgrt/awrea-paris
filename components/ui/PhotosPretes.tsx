"use client";
/**
 * Seconde photo d'une carte, prête avant de se montrer (28/12, vidéo de la Maison : « des fois ça
 * clignote »). Elle ne se fond au survol qu'une fois chargée et décodée : sinon la carte se grisait un
 * instant, ou la photo surgissait au milieu du fondu. `data-prete` se pose sur son cadre
 * (styles/commerce.css) ; une seule écoute pour toutes les cartes, celles des pages suivantes comprises.
 */
import { useEffect } from "react";

const SECONDE = ".product-card__img--alt";

export function PhotosPretes() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    const prete = (img: HTMLImageElement) => {
      const cadre = img.closest<HTMLElement>(SECONDE);
      if (!cadre || !img.naturalWidth) return;
      const poser = () => {
        cadre.dataset.prete = "";
      };
      // décodée maintenant, au calme, plutôt qu'au premier survol
      img.decode().then(poser, poser);
    };
    // le chargement d'une image ne remonte pas : il s'écoute à la descente
    const surChargement = (e: Event) => {
      if (e.target instanceof HTMLImageElement) prete(e.target);
    };
    document.addEventListener("load", surChargement, true);
    for (const img of document.querySelectorAll<HTMLImageElement>(`${SECONDE} img`)) if (img.complete) prete(img);
    return () => document.removeEventListener("load", surChargement, true);
  }, []);
  return null;
}
