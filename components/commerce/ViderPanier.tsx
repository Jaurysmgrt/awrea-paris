"use client";
import { useEffect, useRef } from "react";
import { useCart } from "./CartProvider";

/**
 * Retour d'un paiement Stripe réussi : le panier se vide une fois, ici (il restait intact pendant
 * le paiement, pour qu'une cliente qui renonce le retrouve).
 */
export function ViderPanier() {
  const { dispatch } = useCart();
  const fait = useRef(false);
  useEffect(() => {
    if (fait.current) return;
    fait.current = true;
    void dispatch({ type: "clear" });
  }, [dispatch]);
  return null;
}

/**
 * Paiement enregistré sans détour par Stripe (démonstration) : le serveur a déjà vidé le panier,
 * mais l'en-tête et le tiroir gardaient l'ancien (« Panier (1) » sur la confirmation, visite de la
 * cliente mystère du 08/12). Ils le relisent ici, sans rien effacer : une cliente qui rouvre plus
 * tard sa confirmation retrouve le panier qu'elle a commencé depuis.
 */
export function RelirePanier() {
  const { recharger } = useCart();
  useEffect(() => {
    void recharger();
  }, [recharger]);
  return null;
}
