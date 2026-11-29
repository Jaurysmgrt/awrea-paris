"use client";
/**
 * Bouton d'ouverture de l'assistante. Seul ce bouton fait partie du chargement initial : la fenêtre
 * (et son code) n'est téléchargée qu'à l'approche de l'intention, survol ou focus du bouton, ou à
 * l'ouverture. Textes : document de contenu « assistante ».
 *
 * Il ne recouvre jamais le contenu (arbitrage de design n° 9, parcours UX du 23/11, refonte du
 * 29/11) : absent de la commande, de sa confirmation et du compte ; rendu dans le pied de page
 * (Footer), il en occupe la fin sur téléphone et tablette, et flotte dans la gouttière de droite
 * sur ordinateur, où il s'efface pendant la saisie d'un champ, sur la fiche tant que la colonne de
 * la pièce est à l'écran et tant que le film de l'accueil est visible (styles/signature.css). Le
 * menu du téléphone l'ouvre aussi (OUVRIR_ASSISTANTE).
 */
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTexts } from "@/components/content/Texts";
import { OUVRIR_ASSISTANTE, assistanteMasquee } from "./OuvrirAssistante";

export type AssistantTexts = typeof import("@/content/site/fr/assistante.json");

const loadPanel = () => import("./AssistantPanel");
const AssistantPanel = dynamic(loadPanel, { ssr: false });

export function AssistantLauncher() {
  const t = useTexts<AssistantTexts>("assistante");
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    launcherRef.current?.focus();
  }, []);

  // ouverture demandée par un lien d'un texte (OuvrirAssistante : fenêtre des tailles de la fiche)
  useEffect(() => {
    const ouvrir = () => {
      void loadPanel();
      setMounted(true);
      setOpen(true);
    };
    window.addEventListener(OUVRIR_ASSISTANTE, ouvrir);
    return () => window.removeEventListener(OUVRIR_ASSISTANTE, ouvrir);
  }, []);

  if (assistanteMasquee(pathname)) return null;

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        className="assistant-launcher"
        data-open={open}
        aria-expanded={open}
        aria-controls="assistant-panel"
        onPointerEnter={() => void loadPanel()}
        onFocus={() => void loadPanel()}
        onClick={() => {
          setMounted(true);
          setOpen((v) => !v);
        }}
      >
        <span className="assistant-launcher__mark" aria-hidden="true" />
        <span className="assistant-launcher__label">{open ? t.lanceur.fermer : t.lanceur.ouvrir}</span>
      </button>
      {mounted ? <AssistantPanel open={open} onClose={close} /> : null}
    </>
  );
}
