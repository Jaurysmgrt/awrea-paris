"use client";
/**
 * Couleur choisie sur la fiche d'une pièce (demande du 20/12) : partagée par la galerie, qui montre
 * les photos de cette couleur, et par le choix de la taille, qui ajoute au panier la référence de
 * cette couleur. La couleur vit dans l'adresse (`?couleur=noir`) : un lien partagé ou un retour
 * arrière rouvre la même couleur. La première couleur de la pièce ne s'écrit pas dans l'adresse.
 */
import { createContext, useCallback, useContext, useId, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import type { CouleurPiece } from "@/lib/commerce/types";
import { couleursDe, estTeinte, type Teinte } from "@/lib/commerce/couleurs";
import { useTexts } from "@/components/content/Texts";
import { fill, type CatalogueTexts } from "@/lib/commerce/texts";

const EVENEMENT = "awrea:couleur";

interface ValeurCouleur {
  couleurs: CouleurPiece[];
  teinte: Teinte | null;
  choisir: (t: Teinte) => void;
  /** vrai dès que la visiteuse a choisi une couleur sur la page : la galerie passe alors en fondu */
  choisie: boolean;
}

const Contexte = createContext<ValeurCouleur>({ couleurs: [], teinte: null, choisir: () => {}, choisie: false });

const ecouter = (rappel: () => void) => {
  window.addEventListener(EVENEMENT, rappel);
  window.addEventListener("popstate", rappel);
  return () => {
    window.removeEventListener(EVENEMENT, rappel);
    window.removeEventListener("popstate", rappel);
  };
};
const lireAdresse = () => new URLSearchParams(window.location.search).get("couleur");
const surLeServeur = () => null;

export function CouleurProvider({ couleurs: brutes, children }: { couleurs?: CouleurPiece[]; children: ReactNode }) {
  const couleurs = useMemo(() => couleursDe({ couleurs: brutes }), [brutes]);
  const demandee = useSyncExternalStore(ecouter, lireAdresse, surLeServeur);
  const teinte = estTeinte(demandee) && couleurs.some((c) => c.teinte === demandee) ? demandee : (couleurs[0]?.teinte ?? null);
  const [choisie, setChoisie] = useState(false);
  const choisir = useCallback(
    (t: Teinte) => {
      setChoisie(true);
      const url = new URL(window.location.href);
      if (t === couleurs[0]?.teinte) url.searchParams.delete("couleur");
      else url.searchParams.set("couleur", t);
      window.history.replaceState(window.history.state, "", url);
      window.dispatchEvent(new Event(EVENEMENT));
    },
    [couleurs],
  );
  const valeur = useMemo(() => ({ couleurs, teinte, choisir, choisie }), [couleurs, teinte, choisir, choisie]);
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export const useCouleur = () => useContext(Contexte);

/** Pastilles des couleurs, sous les tailles ; rien quand la pièce n'a qu'une couleur. */
export function ChoixCouleur() {
  const t = useTexts<CatalogueTexts>("catalogue").couleurs;
  const { couleurs, teinte, choisir } = useCouleur();
  const nom = useId();
  if (couleurs.length < 2) return null;
  return (
    <fieldset className="color-picker">
      <legend className="field__label">{teinte ? fill(t.choisie, { couleur: t.noms[teinte] }) : t.legende}</legend>
      <div className="color-picker__options">
        {couleurs.map((c) => (
          <label key={c.teinte} className="pastille" title={t.noms[c.teinte]}>
            <input type="radio" name={nom} value={c.teinte} checked={teinte === c.teinte} onChange={() => choisir(c.teinte)} aria-label={t.noms[c.teinte]} />
            <span className={`pastille__teinte pastille__teinte--${c.teinte}`} aria-hidden="true" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
