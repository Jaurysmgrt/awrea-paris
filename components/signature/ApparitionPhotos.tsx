"use client";
/**
 * Apparition des photos (refonte du 05/12, cahier de la créatrice : apparitions fluides et
 * discrètes) : une photo qui entre dans l'écran se pose en fondu lent, avec un léger recul de
 * l'image dans son cadre, une seule fois. Les photos qui entrent ensemble (une rangée de la
 * boutique) se posent l'une après l'autre, de gauche à droite, quatre au plus (20/12) : leur rang
 * (`--rang`) ne vit que le temps de l'apparition, pour ne pas retarder ensuite le survol. Les textes
 * ne bougent jamais ; les photos déjà à l'écran à l'arrivée s'affichent aussitôt (aucun retard sur
 * la première image). Rien en animations apaisées. Styles : styles/signature.css (.media[data-apparition]).
 */
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** rang le plus haut d'une rangée qui se pose (le quatrième), et durée pendant laquelle il compte (ms) */
const RANG_MAX = 3;
const FIN_DU_RANG = 1000;

export function ApparitionPhotos({ active = true }: { active?: boolean }) {
  const pathname = usePathname();

  useEffect(() => {
    if (!active) return;
    const html = document.documentElement;
    if (html.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        const vues = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
        vues.forEach((e, i) => {
          const m = e.target as HTMLElement;
          m.style.setProperty("--rang", String(Math.min(i, RANG_MAX)));
          m.dataset.apparition = "vue";
          io.unobserve(m);
          window.setTimeout(() => m.style.removeProperty("--rang"), FIN_DU_RANG);
        });
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    const hauteur = window.innerHeight;
    const medias = [...document.querySelectorAll<HTMLElement>("main .media")].filter((m) => {
      const r = m.getBoundingClientRect();
      return r.top >= hauteur;
    });
    for (const m of medias) {
      m.dataset.apparition = "attente";
      io.observe(m);
    }
    return () => {
      io.disconnect();
      for (const m of medias) delete m.dataset.apparition;
    };
  }, [active, pathname]);

  return null;
}
