"use client";
/**
 * Couleur de la barre du navigateur (Chrome sur Android, Safari sur ordinateur) : celle du fond de
 * la page plutôt qu'un noir fixe (décision du 13/12). Blanc cassé le jour, noir la nuit et aux
 * moments du soir : la barre suit le mode Nuit et les ambiances du défilement (Ambiance.tsx), une
 * fois leur glissement fini, pour ne jamais faire de bande d'une autre couleur au-dessus de
 * l'en-tête. Jusqu'au premier calcul, les balises theme-color d'app/layout.tsx suivent le réglage
 * du téléphone. Aucune lecture au défilement : un MutationObserver et la fin du glissement.
 */
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Fond réellement peint derrière l'en-tête (transparent) : celui du corps de la page, sinon de la page. */
function couleurDuFond(): string | null {
  for (const el of [document.body, document.documentElement]) {
    const c = getComputedStyle(el).backgroundColor;
    if (c && c !== "transparent" && !/^rgba\(.*,\s*0\)$/.test(c)) return c;
  }
  return null;
}

export function CouleurNavigateur() {
  const pathname = usePathname();

  useEffect(() => {
    const html = document.documentElement;
    const poser = () => {
      const c = couleurDuFond();
      if (!c) return;
      for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) if (m.content !== c) m.content = c;
    };
    poser();
    // changement de mode ou d'ambiance : tout de suite, puis à la fin du glissement du fond
    const mode = new MutationObserver(poser);
    mode.observe(html, { attributes: true, attributeFilter: ["data-mode", "data-ambiance"] });
    const fin = (e: TransitionEvent) => {
      if (e.target === html || e.target === document.body) poser();
    };
    html.addEventListener("transitionend", fin);
    return () => {
      mode.disconnect();
      html.removeEventListener("transitionend", fin);
    };
  }, [pathname]);

  return null;
}
