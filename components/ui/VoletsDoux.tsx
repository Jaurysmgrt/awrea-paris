"use client";
/**
 * Volets du site (<details class="disclosure"> : fiche d'une pièce, FAQ, filtres, codes du panier) et
 * tous ceux de l'Atelier (23/12) : ils s'ouvrent et se referment en douceur dans tous les navigateurs
 * (lib/deploi.ts). Un seul
 * écouteur pour toute la page ; clavier compris, un appui sur Entrée ou Espace étant un clic.
 * Pendant la fermeture, data-ferme donne tout de suite au signe sa forme « + ».
 */
import { useEffect } from "react";
import { glisser, mesurer } from "@/lib/deploi";
import { prefersReducedMotion } from "@/lib/motion";

function basculer(volet: HTMLDetailsElement) {
  const contenu = [...volet.children].filter((e) => e.tagName !== "SUMMARY");
  const ouvre = !volet.open || "ferme" in volet.dataset;
  const { hauteur, opacites, bouge } = mesurer(volet, contenu);
  const mesure = () => volet.getBoundingClientRect().height;
  let arrivee: number;
  if (ouvre) {
    delete volet.dataset.ferme;
    volet.open = true;
    arrivee = mesure();
  } else {
    volet.open = false;
    arrivee = mesure();
    volet.open = true;
    volet.dataset.ferme = "";
  }
  glisser(volet, { height: `${hauteur}px` }, { height: `${arrivee}px` }, {
    ouvre,
    contenu,
    opacites: bouge || !ouvre ? opacites : contenu.map(() => 0),
    fin: ouvre
      ? undefined
      : () => {
          delete volet.dataset.ferme;
          volet.open = false;
        },
  });
}

export function VoletsDoux() {
  useEffect(() => {
    const clic = (e: MouseEvent) => {
      if (e.defaultPrevented || prefersReducedMotion() || !(e.target instanceof Element)) return;
      const volet = e.target.closest("summary")?.parentElement;
      if (!(volet instanceof HTMLDetailsElement) || !volet.matches(".disclosure, .admin details")) return;
      e.preventDefault();
      basculer(volet);
    };
    document.addEventListener("click", clic);
    return () => document.removeEventListener("click", clic);
  }, []);
  return null;
}
