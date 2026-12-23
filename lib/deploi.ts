"use client";
/**
 * Dépliage en douceur (22/12, « le texte arrive d'un coup, ça fait brusque ») : la hauteur du bloc
 * glisse, puis son contenu se pose en fondu, sans bouger ; il se replie de même, un peu plus vite.
 *
 * En JavaScript plutôt qu'en CSS : animer une hauteur automatique (interpolate-size) n'existe ni dans
 * Safari ni dans Firefox, où tout s'ouvrait d'un coup. Animations apaisées : ouverture immédiate.
 *
 * Trois usages : les volets <details class="disclosure"> (components/ui/VoletsDoux.tsx, pour tout le
 * site), les blocs qu'un bouton React montre ou cache (`deployer`, `deplier`) et les textes qui
 * s'allongent sur place (`etirer`).
 */
import { flushSync } from "react-dom";
import { cssVar, dur, prefersReducedMotion } from "@/lib/motion";

/** Parts de --dur : 0,8 s pour s'ouvrir, 0,48 s pour se refermer (--dur-panneau). */
const OUVRE = 1;
const FERME = 0.6;

const enCours = new WeakMap<HTMLElement, Animation[]>();
const opacite = (e: Element) => Number(getComputedStyle(e).opacity);

/** Mesure d'un bloc avant un changement, dépliage en cours compris : un second clic repart de là où il en est. */
export function mesurer(bloc: HTMLElement, contenu: Element[]) {
  const etat = { hauteur: bloc.getBoundingClientRect().height, opacites: contenu.map(opacite), bouge: enCours.has(bloc) };
  enCours.get(bloc)?.forEach((a) => a.cancel());
  enCours.delete(bloc);
  return etat;
}

/** Fait glisser le bloc d'un état à l'autre ; `fin` change l'état tout de suite (flushSync pour React), une fois en place, sauf s'il est repris entre-temps. */
export function glisser(bloc: HTMLElement, de: Keyframe, a: Keyframe, { ouvre, contenu, opacites, fin }: { ouvre: boolean; contenu: Element[]; opacites: number[]; fin?: () => void }) {
  const duration = dur() * 1000 * (ouvre ? OUVRE : FERME);
  const easing = cssVar("--ease") || "ease";
  bloc.dataset.glisse = "";
  // fill : le bloc tient sa dernière image jusqu'à ce que son nouvel état soit en place, sans éclair
  const hauteur = bloc.animate([de, a], { duration, easing, fill: "forwards" });
  const fondus = contenu.map((c, i) =>
    c.animate(ouvre ? [{ opacity: opacites[i] }, { opacity: opacites[i], offset: 0.1 }, { opacity: 1 }] : [{ opacity: opacites[i] }, { opacity: 0, offset: 0.7 }, { opacity: 0 }], { duration, easing: "linear", fill: "forwards" }),
  );
  enCours.set(bloc, [hauteur, ...fondus]);
  hauteur.onfinish = () => {
    fin?.();
    enCours.delete(bloc);
    [hauteur, ...fondus].forEach((a) => a.cancel());
    delete bloc.dataset.glisse;
  };
}

/** Bloc fermé : sans hauteur, ni marges intérieures, ni l'espace qui le sépare du suivant. */
function ferme(bloc: HTMLElement): Keyframe {
  const ecart = parseFloat(getComputedStyle(bloc.parentElement ?? bloc).rowGap) || 0;
  return { height: "0px", paddingTop: "0px", paddingBottom: "0px", marginBottom: `${-ecart}px` };
}
function ouvert(bloc: HTMLElement): Keyframe {
  const s = getComputedStyle(bloc);
  return { height: `${bloc.getBoundingClientRect().height}px`, paddingTop: s.paddingTop, paddingBottom: s.paddingBottom, marginBottom: s.marginBottom };
}

/** Un bloc qui vient d'apparaître se déplie. */
export function deplier(bloc: HTMLElement | null) {
  if (!bloc || prefersReducedMotion()) return;
  glisser(bloc, ferme(bloc), ouvert(bloc), { ouvre: true, contenu: [bloc], opacites: [0] });
}

/** Un bloc qui va disparaître se replie d'abord ; `retirer` l'enlève une fois replié. */
export function replier(bloc: HTMLElement | null, retirer: () => void) {
  if (!bloc || prefersReducedMotion()) return retirer();
  const { opacites } = mesurer(bloc, [bloc]);
  glisser(bloc, ouvert(bloc), ferme(bloc), { ouvre: false, contenu: [bloc], opacites, fin: () => flushSync(retirer) });
}

/** Un bloc dont le texte s'allonge ou se raccourcit sur place : sa hauteur glisse, ce qui y entre (`apparu`) se pose en fondu. */
export function etirer(bloc: HTMLElement | null, changer: () => void, apparu: () => Element | null) {
  if (!bloc || prefersReducedMotion()) return changer();
  const { hauteur } = mesurer(bloc, []);
  flushSync(changer);
  const arrivee = bloc.getBoundingClientRect().height;
  const ouvre = arrivee > hauteur;
  const contenu = [ouvre ? apparu() : null].filter((e) => e !== null);
  glisser(bloc, { height: `${hauteur}px` }, { height: `${arrivee}px` }, { ouvre, contenu, opacites: contenu.map(() => 0) });
}

/**
 * Change l'état d'un ou plusieurs blocs (le CSS ou `hidden` les montre et les cache) et accompagne le
 * changement. L'état change tout de suite : libellé, chevron et aria-expanded suivent le geste.
 */
export function deployer(blocs: { bloc: HTMLElement | null | undefined; ouvre: boolean }[], changer: () => void) {
  if (prefersReducedMotion()) return changer();
  const suivis = blocs.flatMap(({ bloc, ouvre }) => {
    if (!bloc) return [];
    const display = getComputedStyle(bloc).display;
    const { hauteur, opacites, bouge } = mesurer(bloc, [bloc]);
    return [{ bloc, ouvre, display, hauteur, opacites, bouge, plein: ouvre ? null : ouvert(bloc) }];
  });
  flushSync(changer);
  for (const { bloc, ouvre, display, hauteur, opacites, bouge, plein } of suivis) {
    // un bloc qui se replie reste affiché jusqu'au bout
    if (ouvre) bloc.style.removeProperty("display");
    else bloc.style.setProperty("display", display, "important");
    const depart = bouge ? { height: `${hauteur}px` } : null;
    glisser(bloc, depart ?? (ouvre ? ferme(bloc) : plein!), ouvre ? ouvert(bloc) : ferme(bloc), {
      ouvre,
      contenu: [bloc],
      opacites: bouge ? opacites : [ouvre ? 0 : 1],
      fin: ouvre ? undefined : () => bloc.style.removeProperty("display"),
    });
  }
}
