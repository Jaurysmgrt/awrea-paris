"use client";
/**
 * Questions fréquentes, un thème à la fois (22/12) : les thèmes en onglets posés sur la première ligne de
 * la liste, un trait plus épais sous le thème ouvert. Il glisse sous le thème choisi, dont les questions
 * arrivent en fondu, sans bouger. Motif ARIA « tabs » : flèches, Début, Fin.
 *
 * Toutes les réponses sont dans la page (moteurs de recherche, assistantes, page sans JavaScript, qui
 * les montre l'une sous l'autre). Les panneaux partagent la même case : la page garde sa hauteur d'un
 * thème à l'autre. Chaque thème s'ouvre sur sa première réponse, et la retrouve quand on le quitte.
 *
 * Une adresse peut viser un thème (/faq#theme-2) ou une question (/faq#livraison-frais, liens de la
 * recherche) : le thème s'ouvre, et la question avec lui.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { cssVar, dur } from "@/lib/motion";
import styles from "./faq.module.css";

export type ThemeFaq = { id: string; titre: string; contenu: React.ReactNode };

export function ThemesFaq({ label, themes }: { label: string; themes: ThemeFaq[] }) {
  const [actif, setActif] = useState(0);
  const precedent = useRef(0);
  const onglets = useRef<(HTMLButtonElement | null)[]>([]);
  const panneaux = useRef<(HTMLDivElement | null)[]>([]);
  const liste = useRef<HTMLDivElement>(null);

  const montrer = useCallback((i: number) => {
    setActif(i);
    // les thèmes quittés retrouvent leur première réponse ouverte, les autres fermées
    panneaux.current.forEach((p, k) => {
      if (k !== i) p?.querySelectorAll("details").forEach((d, n) => (d.open = n === 0));
    });
  }, []);

  // le trait glisse de l'ancien thème au nouveau (animations apaisées : --dur presque nul, il y est aussitôt)
  useEffect(() => {
    const [avant, apres] = [onglets.current[precedent.current], onglets.current[actif]];
    precedent.current = actif;
    if (!avant || !apres || avant === apres) return;
    const [a, b] = [avant.getBoundingClientRect(), apres.getBoundingClientRect()];
    apres.animate([{ transform: `translateX(${a.left - b.left}px) scaleX(${a.width / b.width})` }, { transform: "none" }], { pseudoElement: "::after", duration: dur() * 600, easing: cssVar("--ease") || "ease" });
  }, [actif]);

  // adresse qui vise un thème ou une question, à l'arrivée et depuis la recherche ouverte sur la page
  useEffect(() => {
    const viser = () => {
      const cible = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      const i = cible ? panneaux.current.findIndex((p) => p?.contains(cible)) : -1;
      if (!cible || i < 0) return;
      montrer(i);
      if (cible instanceof HTMLDetailsElement) {
        panneaux.current[i]?.querySelectorAll("details").forEach((d) => (d.open = d === cible));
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

  // la bulle « Une question ? » s'efface tant que la liste passe dessous : elle couvrait les + (22/12)
  useEffect(() => {
    const [el, racine] = [liste.current, document.documentElement];
    if (!el) return;
    const io = new IntersectionObserver(([e]) => (racine.dataset.zoneQuestions = String(e.isIntersecting)), { rootMargin: "-80% 0px 0px 0px" });
    io.observe(el);
    return () => {
      io.disconnect();
      delete racine.dataset.zoneQuestions;
    };
  }, []);

  const aller = (i: number) => {
    const n = (i + themes.length) % themes.length;
    onglets.current[n]?.focus();
    montrer(n);
  };

  return (
    <div ref={liste}>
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
            <span className={styles.nom}>{t.titre}</span>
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
