"use client";
/**
 * Ambiances du défilement (refonte du 05/12, cahier de la créatrice : « le fond peut évoluer
 * progressivement du blanc vers le noir et inversement », textes et navigation adaptés).
 *
 * Deux ambiances seulement, claire (blanc cassé) et sombre (noir profond). Chaque section de premier
 * niveau garde son thème (ink pour les moments du soir) ; quand l'une d'elles passe le milieu de
 * l'écran, tout le fond glisse vers sa couleur en une seconde, et l'en-tête, les textes, les filets
 * et les boutons suivent (couleurs --ambiance-bg et --ambiance-fg, styles/tokens.css et
 * styles/signature.css). Quand le pied de page entre dans le dernier tiers de l'écran, la page
 * finit dans le noir : chaque page éditoriale se termine le soir.
 *
 * Seules les pages qui ont un moment du soir glissent ainsi : la boutique, les fiches et le tunnel
 * d'achat gardent leurs couleurs fixes. Depuis le 19/12 (« rends les fonds blancs du site le plus
 * possible »), plus aucune section ni le pied de page ne sont noirs : toutes les sections ont le
 * même ton, et ce composant ne fait rien. Il reste en place pour un moment du soir à venir. Le mode Nuit inverse les moments, comme ses sections.
 * Animations apaisées : la couleur change sans glissement (--dur-ambiance suit --dur).
 * Performance : deux IntersectionObserver, aucune lecture de position au défilement.
 */
import { useEffect } from "react";
import { usePathname } from "next/navigation";

type Ton = "clair" | "sombre";

/** Ton réel d'une section, mode Nuit compris (même règle que styles/tokens.css). */
function ton(el: HTMLElement): Ton {
  const nuit = document.documentElement.dataset.mode === "dark";
  if (el.dataset.theme === "ink") {
    const inverse = nuit && el.dataset.nuit !== "noir" && el.matches(":is(main > .scene, main > article > .scene)");
    return inverse ? "clair" : "sombre";
  }
  return nuit ? "sombre" : "clair";
}

export function Ambiance({ active = true }: { active?: boolean }) {
  const pathname = usePathname();

  useEffect(() => {
    if (!active) return;
    const html = document.documentElement;
    const main = document.querySelector("main");
    if (!main) return;
    // sections de premier niveau seulement : une section posée dans une autre garde sa couleur
    const scenes = [...main.querySelectorAll<HTMLElement>(".scene[data-theme]")].filter((el) => !el.parentElement?.closest(".scene"));
    const tons = new Set(scenes.map(ton));
    if (tons.size < 2) return;
    const pied = document.querySelector<HTMLElement>(".site-footer[data-theme]");
    const gerees = pied ? [...scenes, pied] : scenes;
    for (const el of gerees) el.setAttribute("data-ambiance-scene", "");

    let actif: HTMLElement | null = null;
    let piedVisible = false;
    let anime = 0;
    const appliquer = () => {
      const cible = piedVisible && pied ? pied : actif;
      if (!cible) return;
      html.dataset.ambiance = ton(cible);
      // la première couleur se pose sans glisser ; les suivantes glissent
      if (!anime) anime = requestAnimationFrame(() => (anime = requestAnimationFrame(() => html.setAttribute("data-ambiance-anime", ""))));
    };

    // la section qui passe le milieu de l'écran donne l'ambiance
    const centre = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) actif = e.target as HTMLElement;
        appliquer();
      },
      { rootMargin: "-49% 0px -50% 0px" },
    );
    scenes.forEach((el) => centre.observe(el));

    // le pied de page, dès qu'il occupe le dernier tiers de l'écran
    const bas = new IntersectionObserver(
      ([e]) => {
        piedVisible = e.isIntersecting;
        appliquer();
      },
      { rootMargin: "0px 0px -33% 0px" },
    );
    if (pied) bas.observe(pied);

    // passage Jour ↔ Nuit : les moments s'inversent
    const mode = new MutationObserver(appliquer);
    mode.observe(html, { attributes: true, attributeFilter: ["data-mode"] });

    return () => {
      centre.disconnect();
      bas.disconnect();
      mode.disconnect();
      cancelAnimationFrame(anime);
      for (const el of gerees) el.removeAttribute("data-ambiance-scene");
      html.removeAttribute("data-ambiance-anime");
      delete html.dataset.ambiance;
    };
  }, [active, pathname]);

  return null;
}
