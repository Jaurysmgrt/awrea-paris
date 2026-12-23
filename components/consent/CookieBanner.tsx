"use client";
/**
 * Bandeau cookies : un filet noir très fin, du papier blanc cassé, une typographie fine.
 * Il est là dès la première image de la page (23/12 : « faut qu'ils arrivent directement quand tu
 * arrives »), et vient en fondu seulement quand on le rouvre. Tant qu'aucun choix n'est fait, il est une fenêtre
 * (blocking : voile sur la page, ConsentProvider) dont il faut sortir par un choix ;
 * « Tout refuser » et « Tout accepter » ont exactement le même poids visuel, « Personnaliser » est un
 * bouton à part entière (cahier du 10/11 : trois choix également accessibles). Seules les catégories
 * qui déposent réellement quelque chose sont proposées (content/fr/cookies.ts). Textes en français
 * et en anglais, selon la langue de la page (content/cookies-bandeau.ts).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "@/components/ui/Link";
import { bandeauCookies, categoriesDuBandeau } from "@/content/cookies-bandeau";
import { useLocale } from "@/components/providers/LocaleProvider";
import { deplier } from "@/lib/deploi";
import type { ConsentChoices } from "@/lib/consent";

type Props = {
  /** choix obligatoire : fenêtre au-dessus d'une page voilée */
  blocking: boolean;
  details: boolean;
  /** rouvert depuis « Gérer mes cookies » */
  rouvert: boolean;
  current: ConsentChoices;
  onDetails: () => void;
  onAcceptAll: () => void;
  onRefuseAll: () => void;
  onSave: (choices: ConsentChoices) => void;
};

export function CookieBanner({ blocking, details, rouvert, current, onDetails, onAcceptAll, onRefuseAll, onSave }: Props) {
  const [draft, setDraft] = useState<ConsentChoices>(current);
  const [synced, setSynced] = useState(current);
  if (current !== synced) {
    setSynced(current);
    setDraft(current);
  }
  const listRef = useRef<HTMLUListElement>(null);
  // « Personnaliser » : les catégories se déplient ; ouvertes d'emblée (« Gérer mes cookies »), elles viennent avec le bandeau
  const demande = useRef(false);
  const arriveeChoix = useCallback((e: HTMLElement | null) => {
    if (demande.current) deplier(e);
  }, []);
  const locale = useLocale();
  const t = bandeauCookies[locale];
  const categories = categoriesDuBandeau(locale);
  // à l'ouverture du détail, le focus va à la première catégorie modifiable
  useEffect(() => {
    if (details) listRef.current?.querySelector<HTMLInputElement>("input:not([disabled])")?.focus({ preventScroll: true });
  }, [details]);

  return (
    <section
      className="consent"
      data-details={details}
      data-rouvert={rouvert}
      role={blocking ? "dialog" : undefined}
      aria-modal={blocking || undefined}
      aria-labelledby="consent-title"
      tabIndex={blocking ? -1 : undefined}
      data-lenis-prevent=""
    >
      <div className="consent__inner container">
        <div className="consent__intro">
          <h2 id="consent-title" className="t-h4 consent__title">
            {t.titre}
          </h2>
          <p className="t-note consent__text">
            {t.texte}{" "}
            <Link href="/cookies" className="text-link">
              {t.politique}
            </Link>
          </p>
        </div>

        {details ? (
          <fieldset ref={arriveeChoix} className="consent__choices">
            <legend className="sr-only">{t.legende}</legend>
            <ul ref={listRef} className="consent__list">
              {categories.map((c) => {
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
          <button type="button" className="btn btn--outline consent__btn" data-choix="refuser" onClick={onRefuseAll}>
            {t.refuser}
          </button>
          <button type="button" className="btn btn--outline consent__btn" data-choix="accepter" onClick={onAcceptAll}>
            {t.accepter}
          </button>
          {details ? (
            <button type="button" className="btn consent__btn consent__save" onClick={() => onSave(draft)}>
              {t.enregistrer}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--link consent__btn consent__more"
              data-choix="personnaliser"
              aria-expanded="false"
              onClick={() => {
                demande.current = true;
                onDetails();
              }}
            >
              {t.personnaliser}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
