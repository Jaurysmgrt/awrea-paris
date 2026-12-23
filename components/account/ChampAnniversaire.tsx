"use client";
/**
 * « Anniversaire » dans le compte (demande du 23/12 : « moins compliqué et plus simple, faut que ça soit
 * satisfaisant ») : un seul champ, à la place d'un calendrier. On tape quatre chiffres, les barres se
 * posent seules, et le jour s'écrit en toutes lettres au bout de la ligne, en fondu. L'année reste
 * possible, jamais demandée. Règles et tests : lib/customers/anniversaire.ts.
 */
import { useLayoutEffect, useRef } from "react";
import { completerSaisie, jourEnMots, placeDuChiffre, saisirAnniversaire } from "@/lib/customers/anniversaire";
import { accountCopy as t } from "@/content/fr/account";

export function ChampAnniversaire({ id, texte, onTexte, erreur, maintenant }: { id: string; texte: string; onTexte: (texte: string) => void; erreur: string | null; maintenant: Date }) {
  const champ = useRef<HTMLInputElement>(null);
  /** une correction au milieu du champ : le curseur retrouve sa place une fois la date remise en forme */
  const curseur = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (curseur.current !== null) champ.current?.setSelectionRange(curseur.current, curseur.current);
    curseur.current = null;
  }, [texte]);
  const mots = jourEnMots(texte, maintenant);

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {t.profile.birthday}
      </label>
      <div className="anniversaire">
        <input
          ref={champ}
          id={id}
          className="field__input"
          inputMode="numeric"
          autoComplete="bday"
          placeholder={t.profile.birthdayFormat}
          value={texte}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur ? `${id}-erreur` : `${id}-aide`}
          onChange={(e) => {
            const { value, selectionStart } = e.currentTarget;
            const suite = saisirAnniversaire(value, texte);
            if (selectionStart !== null && selectionStart < value.length) curseur.current = placeDuChiffre(suite, value.slice(0, selectionStart).replace(/\D/g, "").length);
            onTexte(suite);
          }}
          onBlur={() => {
            const entiere = completerSaisie(texte, maintenant);
            if (entiere !== texte) onTexte(entiere);
          }}
        />
        <span className="anniversaire__jour" data-la={mots ? "" : undefined} aria-hidden="true">
          {mots}
        </span>
      </div>
      <p className="sr-only" role="status">
        {mots}
      </p>
      {erreur ? (
        <p id={`${id}-erreur`} className="field__error" role="alert">
          {erreur}
        </p>
      ) : (
        <p id={`${id}-aide`} className="field__hint">
          {t.profile.birthdayHint}
        </p>
      )}
    </div>
  );
}
