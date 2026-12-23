"use client";
import { useEffect } from "react";
import { useConsent } from "@/components/consent/ConsentProvider";
import { compterVue, track } from "@/lib/analytics/track";
import { rememberSeen } from "@/lib/personalization/seen";

/**
 * Consultation d'une fiche produit :
 *  - toujours, un compteur anonyme de vues (une fois par pièce depuis l'arrivée sur le site) ;
 *  - outils de mesure ou de publicité acceptés : l'évènement leur est transmis ;
 *  - personnalisation acceptée : la pièce est retenue (sur l'appareil, et dans le compte si
 *    connectée) pour la rangée « Vos dernières pièces regardées » (DernieresPieces.tsx).
 */
export function ViewTracker({ handle, title, price, collection }: { handle: string; title?: string; price?: number; collection?: string }) {
  const { has } = useConsent();
  const personalization = has("personalization");
  const outils = has("analytics") || has("advertising");

  useEffect(() => {
    compterVue(handle);
  }, [handle]);

  useEffect(() => {
    if (!outils || !title || price == null) return;
    // laisse le temps aux outils, chargés après accord, de s'initialiser (comme PurchaseTracker)
    const t = window.setTimeout(() => track({ name: "view_item", handle, title, price }), 800);
    return () => window.clearTimeout(t);
  }, [outils, handle, title, price]);

  useEffect(() => {
    if (!personalization) return;
    rememberSeen({ kind: "view", handle, collection });
  }, [personalization, handle, collection]);

  return null;
}
