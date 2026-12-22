"use client";
/**
 * Repli : un long texte de lecture montré par ses premières phrases entières ; « Lire la suite » le
 * déplie sur place, « Réduire » le replie (demande de la créatrice du 06/12 : moins de texte à
 * l'écran ; 07/12 : plus de texte coupé par « … », une phrase complète donne une impression
 * d'achevé). La suite reste dans la page, mot pour mot (textes officiels compris, marqués
 * data-officiel), cachée tant que le texte est replié. Jamais replié en mode Édition.
 * Textes du bouton : document « site » › repli.
 */
import { useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { glisser, mesurer } from "@/lib/deploi";
import { prefersReducedMotion } from "@/lib/motion";
import { couperPhrases } from "@/lib/typo/phrases";
import { justifier } from "./Justification";

export function Repli({ texte, plus, moins, actif = true, officiel = false, phrases = 2 }: { texte: string; plus: string; moins: string; actif?: boolean; officiel?: boolean; phrases?: number }) {
  const [ouvert, setOuvert] = useState(false);
  // la suite est dans le texte : elle y reste jusqu'à la fin du repli, le temps de s'effacer
  const [deplie, setDeplie] = useState(false);
  const texteRef = useRef<HTMLParagraphElement>(null);
  const hauteurReplie = useRef(0);
  const suiteDe = (p: HTMLElement) => [...p.querySelectorAll(".repli__suite")];

  // un paragraphe neuf à chaque changement (voir la clé) : il est réglé tout de suite, puis se déplie
  useLayoutEffect(() => {
    const p = texteRef.current;
    if (!p || !hauteurReplie.current) return;
    justifier(p);
    if (!deplie || prefersReducedMotion()) return;
    const contenu = suiteDe(p);
    glisser(p, { height: `${hauteurReplie.current}px` }, { height: `${p.getBoundingClientRect().height}px` }, { ouvre: true, contenu, opacites: contenu.map(() => 0) });
  }, [deplie]);

  const basculer = () => {
    const p = texteRef.current;
    if (!p) return;
    setOuvert(!ouvert);
    if (!deplie) {
      hauteurReplie.current = p.getBoundingClientRect().height;
      setDeplie(true);
    } else if (prefersReducedMotion()) {
      setDeplie(false);
    } else {
      const contenu = suiteDe(p);
      const { hauteur, opacites } = mesurer(p, contenu);
      const arrivee = ouvert ? hauteurReplie.current : p.getBoundingClientRect().height;
      glisser(p, { height: `${hauteur}px` }, { height: `${arrivee}px` }, { ouvre: !ouvert, contenu, opacites, fin: ouvert ? () => flushSync(() => setDeplie(false)) : undefined });
    }
  };
  const id = useId();
  const marque = officiel ? { "data-officiel": "" } : {};
  const [debut, suite] = couperPhrases(texte, phrases);
  if (!actif || !suite)
    return (
      <p className="t-body" {...marque}>
        {texte}
      </p>
    );
  // la clé renouvelle le paragraphe à chaque changement : ses coupures de ligne (Justification.tsx)
  // sont refaites pour sa nouvelle longueur
  return (
    <>
      <p key={deplie ? "deplie" : "replie"} ref={texteRef} id={id} className="t-body repli" data-replie={deplie ? undefined : ""} {...marque}>
        {debut}
        <span className="repli__suite" hidden={!deplie}>
          {suite}
        </span>
      </p>
      <button type="button" className="link repli__bouton" aria-expanded={ouvert} aria-controls={id} onClick={basculer}>
        {ouvert ? moins : plus}
      </button>
    </>
  );
}
