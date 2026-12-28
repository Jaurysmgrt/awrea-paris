"use client";
/**
 * Apparition des photos, « le fondu léger » (21/12 : choix de la créatrice parmi quatre façons
 * filmées sur téléphone, à la place du « tombé » du 20/12, qu'elle n'aimait pas) : une photo qui
 * entre dans l'écran passe de transparente à nette pendant que l'image se pose dans son cadre, une
 * seule fois ; les photos qui entrent ensemble (une rangée de la boutique) arrivent à la fois.
 *
 * À l'arrivée sur le site, les photos déjà à l'écran s'affichent aussitôt (aucun retard sur la
 * première image). En passant d'une page à l'autre, les photos de la page qui arrive se fondent
 * quand le voile du fondu se lève (PageTransition, VOILE_LEVE) : le changement de page se voit sur
 * les photos. Les textes ne bougent jamais ; la seconde photo d'une carte (survol) et les photos
 * hors de l'écran sur le côté (galerie du téléphone) ne sont pas concernées. En revenant en arrière
 * (bouton du navigateur), les photos déjà vues sont là tout de suite, sans fondu ni case vide (28/12 :
 * la page s'affichait un instant sans ses photos). Rien en animations
 * apaisées. Styles : styles/signature.css (.media[data-apparition]).
 */
import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { VOILE_LEVE } from "@/lib/motion";

/** sécurité : les photos arrivent même si le voile ne prévient pas (ms) */
const ATTENTE_MAX = 4500;

export function ApparitionPhotos({ active = true }: { active?: boolean }) {
  const pathname = usePathname();
  // page d'arrivée sur le site, et passage à une autre page depuis
  const depart = useRef<string | null>(null);
  const parti = useRef(false);
  // page retrouvée par « Précédent » ou « Suivant » du navigateur
  const retour = useRef(false);

  useEffect(() => {
    const revenir = () => {
      retour.current = true;
    };
    window.addEventListener("popstate", revenir);
    return () => window.removeEventListener("popstate", revenir);
  }, []);

  // page retrouvée : ses photos sont en cache, elles se peignent avec elle
  useLayoutEffect(() => {
    if (!retour.current) return;
    for (const img of document.querySelectorAll<HTMLImageElement>("main .media:not([data-survol]) img")) {
      const r = img.getBoundingClientRect();
      if (r.bottom < -window.innerHeight || r.top > 2 * window.innerHeight) continue;
      img.decoding = "sync";
      img.loading = "eager";
    }
  }, [pathname]);

  useEffect(() => {
    const retrouvee = retour.current;
    retour.current = false;
    if (depart.current === null) depart.current = pathname;
    else if (pathname !== depart.current) parti.current = true;
    const arrivee = !parti.current;
    if (!active || retrouvee) return;
    const html = document.documentElement;
    if (html.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const m = e.target as HTMLElement;
          m.dataset.apparition = "vue";
          io.unobserve(m);
        }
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
        // une photo hors de l'écran sur le côté (galerie qui glisse) s'affiche aussitôt, sans fondu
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
