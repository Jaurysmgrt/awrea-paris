"use client";
/**
 * Apparition des photos, « le tombé » (20/12, à la place du fondu léger du 05/12, jugé invisible :
 * « pour les animations je trouve que rien ne change ») : une photo qui entre dans l'écran se
 * dévoile de haut en bas, comme un tissu qui tombe, pendant que l'image recule doucement dans son
 * cadre, une seule fois. Les photos qui entrent ensemble (une rangée de la boutique) tombent l'une
 * après l'autre, de gauche à droite, quatre au plus : leur rang (`--rang`) ne vit que le temps de
 * l'apparition, pour ne pas retarder ensuite le survol.
 *
 * À l'arrivée sur le site, les photos déjà à l'écran s'affichent aussitôt (aucun retard sur la
 * première image). En passant d'une page à l'autre, les photos de la page qui arrive tombent
 * quand le voile du fondu se lève (PageTransition, VOILE_LEVE) : le changement de page se voit sur
 * les photos. Les textes ne bougent jamais ; la seconde photo d'une carte (survol) et les photos
 * hors de l'écran sur le côté (galerie du téléphone) ne sont pas concernées. Rien en animations
 * apaisées. Styles : styles/signature.css (.media[data-apparition]).
 */
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { VOILE_LEVE } from "@/lib/motion";

/** rang le plus haut d'une rangée qui tombe (le quatrième), et durée pendant laquelle il compte (ms) */
const RANG_MAX = 3;
const FIN_DU_RANG = 1600;
/** sécurité : les photos tombent même si le voile ne prévient pas (ms) */
const ATTENTE_MAX = 4500;

export function ApparitionPhotos({ active = true }: { active?: boolean }) {
  const pathname = usePathname();
  // page d'arrivée sur le site, et passage à une autre page depuis
  const depart = useRef<string | null>(null);
  const parti = useRef(false);

  useEffect(() => {
    if (depart.current === null) depart.current = pathname;
    else if (pathname !== depart.current) parti.current = true;
    const arrivee = !parti.current;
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

    const toutes = [...document.querySelectorAll<HTMLElement>("main .media:not([data-survol])")];
    // à l'arrivée sur le site : seulement les photos plus bas que l'écran
    const medias = arrivee ? toutes.filter((m) => m.getBoundingClientRect().top >= window.innerHeight) : toutes;
    for (const m of medias) m.dataset.apparition = "attente";

    const observer = () => {
      for (const m of medias) {
        const r = m.getBoundingClientRect();
        // une photo hors de l'écran sur le côté (galerie qui glisse) s'affiche sans tomber
        if (r.right <= 0 || r.left >= window.innerWidth) delete m.dataset.apparition;
        else io.observe(m);
      }
    };

    let minuteur = 0;
    const leve = () => {
      window.clearTimeout(minuteur);
      window.removeEventListener(VOILE_LEVE, leve);
      observer();
    };
    if (!arrivee && html.dataset.voile === "pose") {
      window.addEventListener(VOILE_LEVE, leve);
      minuteur = window.setTimeout(leve, ATTENTE_MAX);
    } else observer();

    return () => {
      window.clearTimeout(minuteur);
      window.removeEventListener(VOILE_LEVE, leve);
      io.disconnect();
      for (const m of medias) delete m.dataset.apparition;
    };
  }, [active, pathname]);

  return null;
}
