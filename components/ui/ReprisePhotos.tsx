"use client";
/**
 * Photo manquée, photo redemandée (22/12, capture de la créatrice : trois cases vides et un « ? » dans
 * Safari sur la page de la collection). Quand la connexion se coupe un instant (ordinateur qui sort de
 * veille, changement de Wi-Fi), les photos demandées à ce moment-là échouent et le navigateur ne les
 * redemande jamais : la case reste cassée jusqu'au rechargement de la page. Ici, toute photo du site qui
 * échoue est redemandée, trois fois au plus, puis encore au retour du réseau ou de la page.
 *
 * Pendant l'attente, `data-panne` efface l'icône et le cadre du navigateur (styles/base.css) ; le texte
 * alternatif reste lu par les lecteurs d'écran.
 */
import { useEffect } from "react";
import { adresseReprise, srcSetReprise } from "@/lib/media";

/** attente avant chaque nouvel essai */
const ATTENTES = [500, 2000, 6000];

export function ReprisePhotos() {
  useEffect(() => {
    const essais = new WeakMap<HTMLImageElement, number>();
    const minuteurs = new Set<number>();
    let numero = 0;

    const redemander = (img: HTMLImageElement) => {
      if (!img.isConnected) return;
      numero += 1;
      if (img.srcset) img.srcset = srcSetReprise(img.srcset, numero);
      img.src = adresseReprise(img.getAttribute("src") ?? "", numero);
    };

    const manquee = (img: HTMLImageElement) => {
      if (!img.getAttribute("src")) return;
      img.dataset.panne = "";
      const n = essais.get(img) ?? 0;
      if (n >= ATTENTES.length) return;
      essais.set(img, n + 1);
      const id = window.setTimeout(() => {
        minuteurs.delete(id);
        redemander(img);
      }, ATTENTES[n]);
      minuteurs.add(id);
    };

    // les évènements d'une image ne remontent pas : ils s'écoutent à la descente
    const surErreur = (e: Event) => {
      if (e.target instanceof HTMLImageElement) manquee(e.target);
    };
    const surChargement = (e: Event) => {
      if (!(e.target instanceof HTMLImageElement)) return;
      delete e.target.dataset.panne;
      essais.delete(e.target);
    };
    // réseau revenu, onglet repris ou page retrouvée par « Précédent » : les cases encore vides repartent
    const reprendre = () => {
      if (document.visibilityState === "hidden") return;
      document.querySelectorAll<HTMLImageElement>("img[data-panne]").forEach((img) => {
        if ((essais.get(img) ?? 0) < ATTENTES.length) return;
        essais.set(img, 0);
        redemander(img);
      });
    };

    document.addEventListener("error", surErreur, true);
    document.addEventListener("load", surChargement, true);
    document.addEventListener("visibilitychange", reprendre);
    window.addEventListener("online", reprendre);
    window.addEventListener("pageshow", reprendre);
    // photos déjà manquées avant que la page ne soit prête
    for (const img of document.images) if (img.currentSrc && img.complete && !img.naturalWidth && !/\.svg/.test(img.currentSrc)) manquee(img);

    return () => {
      document.removeEventListener("error", surErreur, true);
      document.removeEventListener("load", surChargement, true);
      document.removeEventListener("visibilitychange", reprendre);
      window.removeEventListener("online", reprendre);
      window.removeEventListener("pageshow", reprendre);
      minuteurs.forEach((id) => window.clearTimeout(id));
    };
  }, []);
  return null;
}
