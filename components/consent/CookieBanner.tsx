"use client";
/**
 * Bandeau cookies : un filet noir très fin, du papier blanc cassé, une typographie fine.
 * Il apparaît en fondu au bas de l'écran ; tant qu'aucun choix n'est fait, il est une fenêtre
 * (blocking : voile sur la page, ConsentProvider) dont il faut sortir par un choix ;
 * « Tout refuser » et « Tout accepter » ont exactement le même poids visuel, « Personnaliser » est un
 * bouton à part entière (cahier du 10/11 : trois choix également accessibles). Seules les catégories
 * qui déposent réellement quelque chose sont proposées (content/fr/cookies.ts).
 */
import { useEffect, useRef, useState } from "react";
import Link from "@/components/ui/Link";
import { categoriesActives } from "@/content/fr/cookies";
import { useLocale } from "@/components/providers/LocaleProvider";
import type { ConsentChoices } from "@/lib/consent";

type Props = {
  /** choix obligatoire : fenêtre au-dessus d'une page voilée */
  blocking: boolean;
  details: boolean;
  current: ConsentChoices;
  onDetails: () => void;
  onAcceptAll: () => void;
  onRefuseAll: () => void;
  onSave: (choices: ConsentChoices) => void;
};

export function CookieBanner({ blocking, details, current, onDetails, onAcceptAll, onRefuseAll, onSave }: Props) {
  const [draft, setDraft] = useState<ConsentChoices>(current);
  const [synced, setSynced] = useState(current);
  if (current !== synced) {
    setSynced(current);
    setDraft(current);
  }
  const listRef = useRef<HTMLUListElement>(null);
  // bandeau écrit en français (content/fr/cookies.ts) : signalé comme tel sous /en
  const lang = useLocale() !== "fr" ? "fr" : undefined;
  // à l'ouverture du détail, le focus va à la première catégorie modifiable
  useEffect(() => {
    if (details) listRef.current?.querySelector<HTMLInputElement>("input:not([disabled])")?.focus({ preventScroll: true });
  }, [details]);

  return (
    <section
      className="consent"
      data-details={details}
      role={blocking ? "dialog" : undefined}
      aria-modal={blocking || undefined}
      aria-labelledby="consent-title"
      tabIndex={blocking ? -1 : undefined}
      data-lenis-prevent=""
      lang={lang}
    >
      <div className="consent__inner container">
        <div className="consent__intro">
          <h2 id="consent-title" className="t-h4 consent__title">
            Cookies
          </h2>
          <p className="t-note consent__text">
            Les cookies nécessaires font fonctionner le site. Avec votre accord, d’autres mesurent l’audience, personnalisent votre visite et nous aident à faire
            connaître la maison. Vous pouvez changer d’avis à tout moment depuis « Gérer mes cookies », en bas de chaque page.{" "}
            <Link href="/cookies" className="text-link">
              Politique cookies
            </Link>
          </p>
        </div>

        {details ? (
          <fieldset className="consent__choices">
            <legend className="sr-only">Choisir les cookies par catégorie</legend>
            <ul ref={listRef} className="consent__list">
              {categoriesActives.map((c) => {
                const checked = c.always ? true : draft[c.key as keyof ConsentChoices];
                return (
                  <li key={c.key} className="consent__row">
                    <label className="switch">
                      <input
                        type="checkbox"
                        role="switch"
                        checked={checked}
                        disabled={c.always}
                        aria-describedby={`consent-${c.key}`}
                        onChange={(e) => setDraft((d) => ({ ...d, [c.key]: e.target.checked }))}
                      />
                      <span className="switch__track" aria-hidden="true" />
                      <span className="consent__nom">{c.label}</span>
                    </label>
                    <p id={`consent-${c.key}`} className="t-note consent__desc">
                      {c.summary}
                    </p>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ) : null}

        <div className="consent__actions">
          {/* refuser et accepter : toujours le même bouton au filet, de même taille (CNIL) */}
          <button type="button" className="btn btn--outline consent__btn" onClick={onRefuseAll}>
            Tout refuser
          </button>
          <button type="button" className="btn btn--outline consent__btn" onClick={onAcceptAll}>
            Tout accepter
          </button>
          {details ? (
            <button type="button" className="btn consent__btn consent__save" onClick={() => onSave(draft)}>
              Enregistrer mes choix
            </button>
          ) : (
            <button type="button" className="btn btn--link consent__btn consent__more" aria-expanded="false" onClick={onDetails}>
              Personnaliser
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
