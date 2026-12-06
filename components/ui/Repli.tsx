"use client";
/**
 * Repli : un long texte de lecture montré sur quatre lignes ; « Lire la suite » le déplie sur place,
 * « Réduire » le replie (demande de la créatrice du 06/12 : moins de texte à l'écran). Le texte
 * entier reste dans la page, mot pour mot (textes officiels compris, marqués data-officiel), et les
 * lecteurs d'écran le lisent en entier. Jamais replié en mode Édition.
 * Textes du bouton : document « site » › repli.
 */
import { useId, useState, type ReactNode } from "react";

export function Repli({ children, plus, moins, actif = true, officiel = false }: { children: ReactNode; plus: string; moins: string; actif?: boolean; officiel?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  const marque = officiel ? { "data-officiel": "" } : {};
  if (!actif)
    return (
      <p className="t-body" {...marque}>
        {children}
      </p>
    );
  return (
    <>
      <p id={id} className="t-body repli" data-replie={ouvert ? undefined : ""} {...marque}>
        {children}
      </p>
      <button type="button" className="link repli__bouton" aria-expanded={ouvert} aria-controls={id} onClick={() => setOuvert((o) => !o)}>
        {ouvert ? moins : plus}
      </button>
    </>
  );
}
