"use client";
/**
 * Apparition des photos (refonte du 05/12, cahier de la créatrice : apparitions fluides et
 * discrètes) : une photo qui entre dans l'écran se pose en fondu lent, avec un léger recul de
 * l'image dans son cadre, une seule fois. Les textes ne bougent jamais ; les photos déjà à l'écran
 * à l'arrivée s'affichent aussitôt (aucun retard sur la première image). Rien en animations
 * apaisées. Styles : styles/signature.css (.media[data-apparition]).
 */
import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function ApparitionPhotos({ active = true }: { active?: boolean }) {
  const pathname = usePathname();

  useEffect(() => {
    if (!active) return;
    const html = document.documentElement;
    if (html.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.apparition = "vue";
          io.unobserve(e.target);
        }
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
