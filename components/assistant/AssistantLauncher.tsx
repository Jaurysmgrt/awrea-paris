"use client";
/**
 * Bouton d'ouverture de l'assistante. Seul ce bouton fait partie du chargement initial : la fenêtre
 * (et son code) n'est téléchargée qu'à l'approche de l'intention, survol ou focus du bouton, ou à
 * l'ouverture. Textes : document de contenu « assistante ».
 *
 * Il ne recouvre jamais le contenu (arbitrage de design n° 9, parcours UX du 23/11) : absent de la
 * commande, de sa confirmation et du compte ; ailleurs, il s'efface pendant la saisie d'un champ et
 * sur la fiche tant que la barre d'achat ou la colonne de la pièce sont à l'écran
 * (styles/signature.css), et le pied de page lui réserve sa hauteur : pendant que ses colonnes passent
 * dessous, il s'efface, et revient tout en bas (data-pied, 23/12). Sur téléphone et tablette, il
 * s'efface aussi pendant la lecture, quand la page descend, et revient dès qu'elle remonte et en bas
 * de la page (html[data-lecture], 06/12) ; tout en haut, elle laisse le premier écran libre (titre,
 * premier champ d'un formulaire, sommaire : visite du site du 08/12).
 *
 * Verre liquide (demande de la créatrice du 06/12) : la bulle est presque transparente ; data-ton
 * dit au verre s'il doit éclaircir le dessous (libellé noir) ou le fumer (libellé ivoire), selon ce
 * qui passe sous la bulle (sections claires ou noires, pied de page, Jour, Nuit, ambiances) ; sur
 * une photo, le voile s'épaissit (data-photo) : le libellé reste lisible sur une photo sombre d'une
 * section claire (Atelier, 08/12).
 */
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTexts } from "@/components/content/Texts";
import { stripLocale } from "@/lib/i18n/routing";
import { OUVRIR_ASSISTANTE } from "./OuvrirAssistante";

export type AssistantTexts = typeof import("@/content/site/fr/assistante.json");

const loadPanel = () => import("./AssistantPanel");
const AssistantPanel = dynamic(loadPanel, { ssr: false });

/** Pages où la cliente remplit ses coordonnées ou paie : aucune distraction, rien de flottant. */
const SANS_ASSISTANTE = /^\/(?:commande|compte)(?:\/|$)/;
const assistanteMasquee = (pathname: string) => SANS_ASSISTANTE.test(stripLocale(pathname));

/**
 * Ton du verre selon ce qui passe sous la bulle, comme le verre liquide qui s'adapte à ce qu'il
 * recouvre : « sombre » au-dessus d'une section au texte ivoire (moment du soir, pied de page noir,
 * mode Nuit), « clair » sinon. On lit la couleur du texte de l'élément situé sous le centre de la
 * bulle ; la toile ramène toute couleur opaque à #rrggbb. `pied` : la bulle est à la hauteur des
 * liens, du copyright ou des moyens de paiement du pied de page.
 */
const PIED = [".site-footer__cols", ".site-footer__bas"];
function sousLaBulle(bulle: HTMLElement): { ton: "clair" | "sombre"; photo: boolean; pied: boolean } {
  const r = bulle.getBoundingClientRect();
  const trouve = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).find((e) => !bulle.contains(e) && !e.closest(".assistant"));
  const pied = PIED.some((s) => {
    const p = document.querySelector(s)?.getBoundingClientRect();
    return p !== undefined && p.top < r.bottom && p.bottom > r.top;
  });
  // sous un pied de page plus court que l'écran, son fond noir continue (styles/layout.css) : même ton
  const bas = document.querySelector(".site-footer");
  const dessous = !trouve || trouve === document.body || trouve === document.documentElement;
  const sous = (dessous ? bas && bas.getBoundingClientRect().bottom <= r.top + r.height / 2 && bas : trouve) || document.body;
  const photo = sous.matches("img, video, picture, canvas");
  const valeur = getComputedStyle(sous).getPropertyValue("--fg").trim();
  const ctx = document.createElement("canvas").getContext("2d");
  if (!valeur || !ctx) return { ton: "clair", photo, pied };
  ctx.fillStyle = "black";
  ctx.fillStyle = valeur;
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(ctx.fillStyle));
  if (!m) return { ton: "clair", photo, pied };
  const [rouge, vert, bleu] = m.slice(1).map((h) => parseInt(h, 16));
  return { ton: 0.2126 * rouge + 0.7152 * vert + 0.0722 * bleu > 128 ? "sombre" : "clair", photo, pied };
}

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

  // le ton du verre suit ce qui passe dessous : à l'arrivée, à chaque page, pendant le défilement,
  // au changement de mode (Jour, Nuit) et quand une ambiance a fini de glisser
  useEffect(() => {
    const bulle = launcherRef.current;
    if (!bulle) return;
    let image = 0;
    let attente = 0;
    const lire = () => {
      cancelAnimationFrame(image);
      image = requestAnimationFrame(() => {
        const { ton, photo, pied } = sousLaBulle(bulle);
        bulle.dataset.ton = ton;
        bulle.dataset.photo = String(photo);
        bulle.dataset.pied = String(pied);
      });
    };
    const apresGlissement = () => {
      lire();
      // les couleurs d'une ambiance glissent : relire quand elles sont arrivées
      const durees = getComputedStyle(document.documentElement).transitionDuration.split(",").map((d) => parseFloat(d) || 0);
      window.clearTimeout(attente);
      attente = window.setTimeout(lire, Math.max(0, ...durees) * 1000 + 50);
    };
    lire();
    const observateur = new MutationObserver(apresGlissement);
    observateur.observe(document.documentElement, { attributes: true, attributeFilter: ["data-ambiance", "data-mode"] });
    window.addEventListener("scroll", lire, { passive: true });
    window.addEventListener("resize", lire);
    return () => {
      observateur.disconnect();
      window.removeEventListener("scroll", lire);
      window.removeEventListener("resize", lire);
      cancelAnimationFrame(image);
      window.clearTimeout(attente);
    };
  }, [pathname]);

  // pendant la lecture (la page descend), la bulle laisse le texte libre ; elle revient dès que la
  // page remonte et tout en bas (le pied de page lui réserve sa place). Tout en haut (« haut »), le
  // téléphone garde le premier écran libre (styles/signature.css)
  useEffect(() => {
    const html = document.documentElement;
    let avant = window.scrollY;
    const SEUIL = 8;
    const suivre = () => {
      const y = window.scrollY;
      const enBas = y + window.innerHeight >= document.documentElement.scrollHeight - SEUIL;
      if (enBas) html.dataset.lecture = "false";
      else if (y <= SEUIL) html.dataset.lecture = "haut";
      else if (y - avant > SEUIL) html.dataset.lecture = "true";
      else if (avant - y > SEUIL) html.dataset.lecture = "false";
      else return;
      avant = y;
    };
    // à l'arrivée sur une page (ou de retour en arrière, déjà défilée) ; une page courte, qui ne
    // défile pas, est déjà « en bas » : la bulle y reste visible
    const court = document.documentElement.scrollHeight - window.innerHeight <= SEUIL;
    html.dataset.lecture = window.scrollY <= SEUIL && !court ? "haut" : "false";
    window.addEventListener("scroll", suivre, { passive: true });
    return () => {
      window.removeEventListener("scroll", suivre);
      delete html.dataset.lecture;
    };
  }, [pathname]);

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
