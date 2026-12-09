"use client";
/**
 * SIGNATURE 6 — Loupe dentelle.
 * Une loupe circulaire suit le curseur et grossit le détail de la dentelle.
 * Au tactile : appui long pour faire apparaître la loupe, puis glisser le doigt.
 * Au clavier : le bouton « Voir le détail en grand » ouvre l'image agrandie.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Image } from "@/lib/commerce/types";
import { Media, srcSet } from "@/components/ui/Media";
import { Icon } from "@/components/ui/Icon";
import { useTexts } from "@/components/content/Texts";
import type { CatalogueTexts } from "@/lib/commerce/texts";

const ZOOM = 2.6;

/** `note` : mention placée dans la même légende que « Voir le détail en grand » (visuel provisoire),
 *  pour qu'une photo n'ait jamais deux légendes empilées et décalées l'une sous l'autre. */
export function LaceLoupe({ image, hint = true, eager, note }: { image: Image; hint?: boolean; eager?: boolean; note?: ReactNode }) {
  const t = useTexts<CatalogueTexts>("catalogue").galerie;
  const ref = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [on, setOn] = useState(false);
  // la grande photo de la lentille ne se charge qu'à la première apparition de la loupe : chargée
  // d'avance, elle empêchait Chromium de peindre la photo de la galerie (même adresse)
  const [armed, setArmed] = useState(false);
  const full = srcSet(image.src).src;

  useEffect(() => {
    const el = ref.current;
    const l = lens.current;
    if (!el || !l) return;
    let pressTimer = 0;
    let touchActive = false;

    const place = (clientX: number, clientY: number) => {
      const r = el.getBoundingClientRect();
      const x = Math.min(Math.max(clientX - r.left, 0), r.width);
      const y = Math.min(Math.max(clientY - r.top, 0), r.height);
      l.style.setProperty("--lx", `${x}px`);
      l.style.setProperty("--ly", `${y}px`);
      l.style.backgroundSize = `${r.width * ZOOM}px ${r.height * ZOOM}px`;
      l.style.backgroundPosition = `${-(x * ZOOM - l.offsetWidth / 2)}px ${-(y * ZOOM - l.offsetHeight / 2)}px`;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        setArmed(true);
        setOn(true);
        place(e.clientX, e.clientY);
      } else if (touchActive) {
        e.preventDefault();
        place(e.clientX, e.clientY);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      window.clearTimeout(pressTimer);
      pressTimer = window.setTimeout(() => {
        touchActive = true;
        el.dataset.touch = "true";
        setArmed(true);
        setOn(true);
        place(e.clientX, e.clientY);
      }, 260);
    };
    const end = () => {
      window.clearTimeout(pressTimer);
      touchActive = false;
      el.dataset.touch = "false";
      setOn(false);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchActive) e.preventDefault();
      else window.clearTimeout(pressTimer);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerleave", end);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("contextmenu", (e) => touchActive && e.preventDefault());
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerleave", end);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      el.removeEventListener("touchmove", onTouchMove);
    };
  }, []);

  return (
    <figure className="loupe">
      <div ref={ref} className="loupe__stage" data-on={on}>
        <Media image={image} ratio="portrait" sizes="(min-width: 64rem) 50vw, 100vw" eager={eager} />
        <div ref={lens} className="loupe__lens" aria-hidden="true" style={armed ? { backgroundImage: `url(${full})` } : undefined} />
      </div>
      <figcaption className="loupe__caption">
        {hint ? (
          <span className="t-note">
            <span className="loupe__hint-pointer">{t.survol}</span>
            <span className="loupe__hint-touch">{t.appui}</span>
          </span>
        ) : null}
        {note}
        <button type="button" className="link link--quiet" onClick={() => dialog.current?.showModal()}>
          {t.agrandir}
        </button>
      </figcaption>
      <dialog ref={dialog} className="zoom-dialog" aria-label={image.alt} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <button type="button" className="icon-btn zoom-dialog__close" onClick={() => dialog.current?.close()} aria-label={t.fermer}>
          <Icon name="close" />
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={full} alt={image.alt} loading="lazy" />
      </dialog>
    </figure>
  );
}
