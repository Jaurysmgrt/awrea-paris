"use client";
/**
 * Questions fréquentes, un thème à la fois (22/12) : les thèmes en grandes lettres d'un côté, les
 * questions du thème choisi de l'autre. Le thème ouvert garde l'encre et les autres s'estompent, comme
 * dans le menu ; ses questions arrivent en fondu, sans bouger. Motif ARIA « tabs » : flèches, Début, Fin.
 *
 * Toutes les réponses sont dans la page (moteurs de recherche, assistantes, page sans JavaScript, qui
 * les montre l'une sous l'autre). Les panneaux partagent la même case : la page garde sa hauteur d'un
 * thème à l'autre, et les questions du thème quitté se referment.
 *
 * Une adresse peut viser un thème (/faq#theme-2) ou une question (/faq#livraison-frais, liens de la
 * recherche) : le thème s'ouvre, et la question avec lui.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./faq.module.css";

export type ThemeFaq = { id: string; titre: string; contenu: React.ReactNode };

export function ThemesFaq({ label, themes }: { label: string; themes: ThemeFaq[] }) {
  const [actif, setActif] = useState(0);
  const onglets = useRef<(HTMLButtonElement | null)[]>([]);
  const panneaux = useRef<(HTMLDivElement | null)[]>([]);

  const montrer = useCallback((i: number) => {
    setActif(i);
    panneaux.current.forEach((p, k) => {
      if (k !== i) p?.querySelectorAll("details[open]").forEach((d) => d.removeAttribute("open"));
    });
  }, []);

  // adresse qui vise un thème ou une question, à l'arrivée et depuis la recherche ouverte sur la page
  useEffect(() => {
    const viser = () => {
      const cible = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      const i = cible ? panneaux.current.findIndex((p) => p?.contains(cible)) : -1;
      if (!cible || i < 0) return;
      montrer(i);
      if (cible instanceof HTMLDetailsElement) {
        cible.open = true;
        cible.scrollIntoView({ block: "start" });
      }
    };
    viser();
    const navigation = (window as { navigation?: EventTarget }).navigation;
    window.addEventListener("hashchange", viser);
    navigation?.addEventListener("currententrychange", viser);
    return () => {
      window.removeEventListener("hashchange", viser);
      navigation?.removeEventListener("currententrychange", viser);
    };
  }, [montrer]);

  const aller = (i: number) => {
    const n = (i + themes.length) % themes.length;
    onglets.current[n]?.focus();
    montrer(n);
  };

  return (
    <div className={styles.grille}>
      <div role="tablist" aria-label={label} className={styles.themes}>
        {themes.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              onglets.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`onglet-${t.id}`}
            aria-selected={i === actif}
            aria-controls={`theme-${i}`}
            tabIndex={i === actif ? 0 : -1}
            className={styles.theme}
            onClick={() => montrer(i)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") aller(i + 1);
              else if (e.key === "ArrowLeft" || e.key === "ArrowUp") aller(i - 1);
              else if (e.key === "Home") aller(0);
              else if (e.key === "End") aller(themes.length - 1);
              else return;
              e.preventDefault();
            }}
          >
            {t.titre}
          </button>
        ))}
      </div>
      <div className={styles.panneaux}>
        {themes.map((t, i) => (
          <div
            key={t.id}
            ref={(el) => {
              panneaux.current[i] = el;
            }}
            role="tabpanel"
            id={`theme-${i}`}
            aria-labelledby={`onglet-${t.id}`}
            data-actif={i === actif}
            className={styles.panneau}
          >
            <h2 className={`t-h3 ${styles.titre}`}>{t.titre}</h2>
            {t.contenu}
          </div>
        ))}
      </div>
    </div>
  );
}
