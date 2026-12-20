"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Product, Variant } from "@/lib/commerce/types";
import { useCart } from "./CartProvider";
import { SizePicker } from "./SizePicker";
import { SizeFinder } from "./SizeFinder";
import { TableauTailles } from "./TableauTailles";
import { WishlistButton } from "./WishlistButton";
import { Icon } from "@/components/ui/Icon";
import { BoutonFermer } from "@/components/ui/BoutonFermer";
import { useTexts } from "@/components/content/Texts";
import { useLocale } from "@/components/providers/LocaleProvider";
import { formatPrice } from "@/lib/format";
import { delaiText, fill, type CatalogueTexts } from "@/lib/commerce/texts";
import { prefersReducedMotion } from "@/lib/motion";
import { variantesCouleur } from "@/lib/commerce/couleurs";
import { ChoixCouleur, useCouleur } from "./Couleur";

/**
 * Commande d'une pièce créée sur demande : le délai de fabrication d'abord, bien visible, puis le
 * choix de la taille (toutes se commandent), l'ajout au panier et le guide des tailles.
 * `stickyBar` : sur téléphone et tablette, une barre d'achat reste en bas de l'écran tant que le
 * bouton principal n'est pas visible (même taille choisie, même panier).
 * `aide` : liens vers le guide complet et le rendez-vous de conseil, donnés par la page (ils
 * vivaient dans la rubrique « Coupe et taille », retirée le 10/11).
 */
export function ProductForm({ product, stickyBar = false, aide }: { product: Product; stickyBar?: boolean; aide?: ReactNode }) {
  const t = useTexts<CatalogueTexts>("catalogue");
  const locale = useLocale();
  const { dispatch, busy } = useCart();
  const [variant, setVariant] = useState<Variant | null>(product.variants.length === 1 ? product.variants[0] : null);
  const [showError, setShowError] = useState(false);
  const guide = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [barVisible, setBarVisible] = useState(false);
  const delai = delaiText(t, product.leadTime);
  // la couleur choisie sur la fiche (pastilles sous les tailles) : sa référence pour cette taille
  const { teinte, couleurs } = useCouleur();

  const add = async () => {
    if (!variant) {
      setShowError(true);
      return;
    }
    const ref = variantesCouleur(product, teinte).find((x) => x.size === variant.size) ?? variant;
    const taille = variant.size === "TU" ? t.taille.unique : variant.size;
    const announce = teinte && couleurs.length ? fill(t.couleurs.annonce, { piece: product.title, taille, couleur: t.couleurs.noms[teinte] }) : fill(t.achat.annonceTaille, { piece: product.title, taille: variant.size });
    await dispatch({ type: "add", variantId: ref.id }, { openAfter: true, announce });
  };

  // barre d'achat : visible tant que les boutons principaux sont hors de l'écran
  useEffect(() => {
    const el = actionsRef.current;
    if (!stickyBar || !el) return;
    const io = new IntersectionObserver(([e]) => setBarVisible(!e.isIntersecting), { rootMargin: "0px 0px -10% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [stickyBar]);
  useEffect(() => {
    if (!stickyBar) return;
    document.documentElement.dataset.buybar = barVisible ? "true" : "false";
    return () => void delete document.documentElement.dataset.buybar;
  }, [stickyBar, barVisible]);
  // colonne de la pièce (data-zone-achat, sinon ce formulaire) à l'écran : l'assistante s'efface,
  // elle ne couvre ni les tailles, ni l'ajout au panier, ni le partage (styles/signature.css)
  useEffect(() => {
    const el = formRef.current?.closest<HTMLElement>("[data-zone-achat]") ?? formRef.current;
    if (!stickyBar || !el) return;
    const root = document.documentElement;
    const io = new IntersectionObserver(([e]) => {
      root.dataset.zoneAchat = e.isIntersecting ? "true" : "false";
    });
    io.observe(el);
    return () => {
      io.disconnect();
      delete root.dataset.zoneAchat;
    };
  }, [stickyBar]);

  const barAction = () => {
    const target = !variant ? formRef.current?.querySelector<HTMLElement>(".size-picker") : null;
    if (!target) return void add();
    target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
    target.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
    setShowError(true);
  };

  return (
    <div ref={formRef} className="product-form stack-m">
      <div className="product-form__sizes">
        <SizePicker
          product={product}
          value={variant?.id ?? null}
          onChange={(v) => {
            setVariant(v);
            setShowError(false);
          }}
        />
        {/* le guide des tailles, avec sa règle (cahier du 23/11) */}
        <button type="button" className="link link--quiet link--icone" onClick={() => guide.current?.showModal()}>
          <Icon name="regle" className="icone" />
          {t.taille.trouver}
        </button>
      </div>
      {/* pastilles des couleurs, sous les tailles (20/12) ; rien pour une pièce d'une seule couleur */}
      <ChoixCouleur />
      {/* taille et mesures de la mannequin, données par la Maison (jamais inventées) : sous le choix
          de la taille, là où la cliente hésite (06/12) ; rien tant que la ligne est vide */}
      {product.model ? <p className="t-note t-left">{product.model}</p> : null}
      {/* vide tant qu'il n'y a rien à dire (retour du 01/11 : trop de texte sur la fiche) ; toujours
          présent pour que les lecteurs d'écran annoncent la taille choisie ou l'oubli */}
      {/* taille oubliée : dite comme les autres erreurs des formulaires (filet, couleur du texte) */}
      <p className={`${!variant && showError ? "field__error" : "t-note"} t-left product-form__status`} aria-live="polite">
        {variant ? fill(t.taille.choisie, { taille: variant.size === "TU" ? t.taille.unique : variant.size, delai }) : showError ? t.taille.manquante : null}
      </p>

      <div ref={actionsRef} className="product-form__actions">
        <button type="button" className="btn btn--solid btn--block" onClick={add} disabled={busy}>
          {t.achat.ajouter}
        </button>
        <WishlistButton handle={product.handle} title={product.title} />
      </div>

      {stickyBar ? (
        <div className="buy-bar" data-visible={barVisible} inert={!barVisible}>
          <div className="buy-bar__info">
            <span className="buy-bar__title">{product.title}</span>
            <span className="price buy-bar__price">
              {formatPrice(product.price, locale)}
              {variant && variant.size !== "TU" ? ` · ${variant.size}` : ""}
            </span>
          </div>
          <button type="button" className="btn btn--solid buy-bar__btn" onClick={barAction} disabled={busy}>
            {!variant ? t.achat.choisirTaille : t.achat.ajouter}
          </button>
        </div>
      ) : null}

      <dialog ref={guide} className="modal scene" data-theme="ivory" aria-labelledby="size-guide-title" onClick={(e) => e.target === guide.current && guide.current?.close()}>
        <div className="modal__inner stack-m">
          <header className="modal__head">
            <h2 id="size-guide-title" className="t-h4">
              {t.taille.guideTitre}
            </h2>
            <BoutonFermer onClick={() => guide.current?.close()} nom={t.taille.fermerGuide} />
          </header>
          {/* le calculateur d'abord, comme le promet le bouton ; le tableau et l'aide ensuite
              (parcours UX du 23/11) */}
          {product.variants.length > 1 ? (
            <SizeFinder
              product={product}
              onPick={(size) => {
                const v = product.variants.find((x) => x.size === size);
                if (v) {
                  setVariant(v);
                  setShowError(false);
                }
                guide.current?.close();
              }}
            />
          ) : null}
          <div className="table-scroll">
            <TableauTailles t={t.taille.tableau} legendeClassName="t-note table__legende" empilee />
          </div>
          {product.fit ? <p className="t-body">{product.fit}</p> : null}
          {aide}
        </div>
      </dialog>
    </div>
  );
}
