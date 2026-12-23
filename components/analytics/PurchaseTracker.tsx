"use client";
import { useEffect } from "react";
import { useConsent } from "@/components/consent/ConsentProvider";
import { track } from "@/lib/analytics/track";

/** Conversion « achat » envoyée une seule fois par commande, aux seuls outils acceptés (rien sans accord). */
export function PurchaseTracker({ number, value, items }: { number: string; value: number; items: number }) {
  const { has } = useConsent();
  const outils = has("analytics") || has("advertising");
  useEffect(() => {
    if (!outils) return;
    const key = `awrea_purchase_${number}`;
    // laisse le temps aux outils (chargés après accord) de s'initialiser ; sans outil, rien n'est noté
    const t = window.setTimeout(() => {
      const w = window as Window & { plausible?: unknown; gtag?: unknown; fbq?: unknown; ttq?: unknown };
      if (!w.plausible && !w.gtag && !w.fbq && !w.ttq) return;
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "1");
      } catch {
        /* stockage indisponible */
      }
      track({ name: "purchase", number, value, items });
    }, 800);
    return () => window.clearTimeout(t);
  }, [outils, number, value, items]);
  return null;
}
