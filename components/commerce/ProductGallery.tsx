"use client";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/commerce/types";
import { Media } from "@/components/ui/Media";
import { VideoLazy } from "@/components/ui/VideoLazy";
import { LaceLoupe } from "@/components/signature/LaceLoupe";
import { useTexts } from "@/components/content/Texts";
import { fill, type CatalogueTexts } from "@/lib/commerce/texts";
import { imagesCouleur } from "@/lib/commerce/couleurs";
import { useCouleur } from "./Couleur";
import { disposer } from "@/lib/commerce/galerie";

/**
 * Galerie : empilée sur grand écran, carrousel à défilement magnétique sur mobile. La loupe
 * dentelle n'apparaît que si la pièce a une photographie de détail ; chaque visuel provisoire porte
 * sa mention discrète. Toutes les photos se chargent avec la page : dans le carrousel, une photo
 * en chargement différé restait une case grise tant qu'on n'avait pas glissé jusqu'à elle.
 * Une seule légende par photo, sur une ligne avec « Voir le détail en grand » pour la loupe ; dans le
 * carrousel, seule la photo affichée montre la sienne (celle de la photo suivante, à demi visible au
 * bord de l'écran, était coupée : « Voir l… », « Visuel p… »).
 *
 * Photos ajoutées dans l'Atelier (21/12 : « c'est pas la même dimension… ça fait en doublons avec la
 * loupe ») : la photo de détail qui est déjà dans la galerie y reçoit la loupe à sa place, sans être
 * montrée une seconde fois ; sur grand écran, une photo qui resterait seule sur sa ligne prend toute
 * la largeur, comme la première : jamais une petite photo à côté d'un vide.
 */
export function ProductGallery({ product }: { product: Product }) {
  // la couleur choisie sur la fiche : ses photos d'abord ; la galerie repart de la première photo,
  // et ses photos se posent en fondu quand la visiteuse change de couleur (jamais à l'arrivée)
  const { teinte, choisie } = useCouleur();
  return <Galerie key={teinte ?? ""} product={product} images={imagesCouleur(product, teinte)} fondu={choisie} />;
}

function Galerie({ product, images, fondu }: { product: Product; images: Product["images"]; fondu: boolean }) {
  const t = useTexts<CatalogueTexts>("catalogue");
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const [defile, setDefile] = useState(false);
  const slides = disposer(images, product);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        // la photo affichée : visible aux trois cinquièmes au moins (la voisine, à demi visible au
        // bord, « croise » aussi le carrousel dès le chargement sans être celle qu'on regarde)
        for (const e of entries) if (e.intersectionRatio >= 0.6) setIndex(Number((e.target as HTMLElement).dataset.index));
      },
      { root: el, threshold: 0.6 },
    );
    el.querySelectorAll("li").forEach((li) => io.observe(li));
    // le masquage des légendes des photos voisines n'agit qu'une fois la photo affichée suivie
    if (el.parentElement) el.parentElement.dataset.pret = "true";
    // au clavier (22/12) : sans photo de détail à ouvrir (Kira, Evina), rien n'arrêtait la touche Tab dans
    // le carrousel ; il reçoit le focus quand il défile, et les flèches passent d'une photo à l'autre
    const taille = new ResizeObserver(() => setDefile(el.scrollWidth > el.clientWidth + 1));
    taille.observe(el);
    return () => {
      io.disconnect();
      taille.disconnect();
    };
  }, []);

  return (
    <div className="gallery" data-fondu={fondu || undefined}>
      <ul ref={track} className="gallery__track" tabIndex={defile ? 0 : undefined} aria-label={fill(t.galerie.photos, { piece: product.title })}>
        {slides.map((s, i) => (
          <li
            key={s.key}
            data-index={i}
            data-active={i === index || undefined}
            data-large={s.large || undefined}
            className={`gallery__slide gallery__slide--${s.kind}${s.loupe ? " gallery__slide--loupe" : ""}`}
          >
            {s.kind === "image" && s.loupe ? (
              <LaceLoupe image={s.img} hint={false} eager priority={i === 0} />
            ) : s.kind === "image" ? (
              <Media image={s.img} priority={i === 0} eager sizes="(min-width: 64rem) 50vw, 88vw" />
            ) : s.kind === "video" && product.video ? (
              <VideoLazy src={product.video.src} poster={product.video.poster} label={product.video.alt} className="media media--portrait" />
            ) : s.kind === "loupe" ? (
              <LaceLoupe image={s.img} hint={false} eager />
            ) : null}
          </li>
        ))}
      </ul>
      {slides.length > 1 ? (
        <p className="gallery__count t-label" aria-hidden="true">
          {index + 1} / {slides.length}
        </p>
      ) : null}
    </div>
  );
}

