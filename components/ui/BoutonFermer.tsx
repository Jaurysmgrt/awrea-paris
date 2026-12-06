"use client";

/**
 * Bouton « Fermer » des panneaux et des fenêtres (panier, assistante, guide des tailles, recherche,
 * fenêtre d'offre) : le mot, puis une croix au fil, au même dessin partout (revue du 06/12 ; style
 * `.fermer`, styles/components.css). Le mot vient des textes du site (`site.menu.fermer`), sauf
 * `libelle` ; `nom` précise le nom accessible (« Fermer le panier »), qui commence toujours par le
 * mot visible (WCAG 2.5.3). Les croix posées sur une photo (image agrandie, silhouette) restent des
 * icônes seules (`.icon-btn`), comme le bouton du menu garde sa place dans l'en-tête.
 */
import { useTexts } from "@/components/content/Texts";
import { Icon } from "./Icon";

type SiteTexts = typeof import("@/content/site/fr/site.json");

export function BoutonFermer({ onClick, nom, libelle, className }: { onClick: () => void; nom?: string; libelle?: string; className?: string }) {
  const site = useTexts<SiteTexts>("site");
  const mot = libelle ?? site.menu.fermer;
  return (
    <button type="button" className={className ? `fermer ${className}` : "fermer"} onClick={onClick} aria-label={nom && nom !== mot ? nom : undefined}>
      <span className="fermer__mot">{mot}</span>
      <Icon name="close" className="icone" />
    </button>
  );
}
