"use client";
/**
 * Repli : un long texte de lecture montré par ses premières phrases entières ; « Lire la suite » le
 * déplie sur place, « Réduire » le replie (demande de la créatrice du 06/12 : moins de texte à
 * l'écran ; 07/12 : plus de texte coupé par « … », une phrase complète donne une impression
 * d'achevé). La suite reste dans la page, mot pour mot (textes officiels compris, marqués
 * data-officiel), cachée tant que le texte est replié. Jamais replié en mode Édition.
 * Textes du bouton : document « site » › repli.
 */
import { useId, useState } from "react";
import { couperPhrases } from "@/lib/typo/phrases";

export function Repli({ texte, plus, moins, actif = true, officiel = false, phrases = 2 }: { texte: string; plus: string; moins: string; actif?: boolean; officiel?: boolean; phrases?: number }) {
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  const marque = officiel ? { "data-officiel": "" } : {};
  const [debut, suite] = couperPhrases(texte, phrases);
  if (!actif || !suite)
    return (
      <p className="t-body" {...marque}>
        {texte}
      </p>
    );
  // la clé renouvelle le paragraphe à chaque ouverture : la justification (Justification.tsx) le
  // reprend avec sa nouvelle longueur
  return (
    <>
      <p key={ouvert ? "ouvert" : "replie"} id={id} className="t-body repli" data-replie={ouvert ? undefined : ""} {...marque}>
        {debut}
        <span className="repli__suite" hidden={!ouvert}>
          {suite}
        </span>
      </p>
      <button type="button" className="link repli__bouton" aria-expanded={ouvert} aria-controls={id} onClick={() => setOuvert((o) => !o)}>
        {ouvert ? moins : plus}
      </button>
    </>
  );
}
