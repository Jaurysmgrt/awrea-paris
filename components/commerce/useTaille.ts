"use client";
/**
 * Choix de la taille et ajout au panier, les mêmes sur la fiche et dans la liste d'envies (23/12,
 * « le panier ne fonctionne pas sur tous les modèles » : sans taille choisie, le bouton n'écrivait
 * qu'une petite phrase, et la pièce semblait ne pas s'ajouter).
 *  - cliente connectée : la taille enregistrée dans son compte est déjà choisie, comme le promet
 *    « Mes tailles » ; elle ne remplace jamais une taille que la cliente vient de toucher ;
 *  - taille oubliée : le bouton appelle les tailles, et la taille touchée ajoute aussitôt la pièce.
 *    Au clavier, les flèches parcourent les tailles sans rien ajouter : le bouton ajoute ensuite.
 */
import { useEffect, useRef, useState } from "react";
import type { Product, Variant } from "@/lib/commerce/types";
import { tailleDuCompte } from "@/lib/commerce/tailles-compte";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * Appelle les tailles de cette zone : amenées à l'écran si elles n'y sont pas entières, allumées
 * l'une après l'autre (`data-appel`, styles/commerce.css), le curseur sur la première.
 */
export function appelerTailles(zone: HTMLElement | null | undefined) {
  const tailles = zone?.querySelector<HTMLElement>(".size-picker");
  if (!tailles) return;
  const { top, bottom } = tailles.getBoundingClientRect();
  if (top < innerHeight * 0.15 || bottom > innerHeight * 0.85) tailles.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
  delete tailles.dataset.appel;
  void tailles.offsetWidth; // l'animation reprend à chaque appel
  tailles.dataset.appel = "";
  tailles.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
}

/** `ajout` : la taille touchée ajoutera aussitôt la pièce ; `rappel` : au clavier, elle se choisit d'abord. */
export type Oubli = "ajout" | "rappel" | null;

export function useTaille(product: Product, ajouter: (v: Variant) => void) {
  const [variant, setVariant] = useState<Variant | null>(product.variants.length === 1 ? product.variants[0] : null);
  const [duCompte, setDuCompte] = useState(false);
  const [oubli, setOubli] = useState<Oubli>(null);
  const zone = useRef<HTMLDivElement>(null);
  const touchee = useRef(false);

  useEffect(() => {
    let present = true;
    void tailleDuCompte(product).then((v) => {
      if (!present || !v || touchee.current) return;
      setVariant(v);
      setDuCompte(true);
    });
    return () => {
      present = false;
    };
  }, [product]);

  /** Taille choisie, au doigt ou à la souris (`auDoigt`), au clavier, ou par « Trouver ma taille ». */
  const choisir = (v: Variant, auDoigt: boolean) => {
    touchee.current = true;
    setVariant(v);
    setDuCompte(false);
    setOubli(null);
    if (oubli === "ajout" && auDoigt) ajouter(v);
  };

  /** « Ajouter au panier » : la pièce part dans la taille choisie, sinon les tailles sont appelées. */
  const demander = (auDoigt: boolean) => {
    if (variant) return ajouter(variant);
    setOubli(auDoigt ? "ajout" : "rappel");
    appelerTailles(zone.current);
  };

  return { variant, duCompte, oubli, zone, choisir, demander };
}
