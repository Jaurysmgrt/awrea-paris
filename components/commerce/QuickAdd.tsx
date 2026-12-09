"use client";
import Link from "@/components/ui/Link";
import { useRef, useState } from "react";
import type { Product, Variant } from "@/lib/commerce/types";
import { useCart } from "./CartProvider";
import { SizePicker } from "./SizePicker";
import { Media } from "@/components/ui/Media";
import { Price } from "@/components/ui/Price";
import { useTexts } from "@/components/content/Texts";
import { delaiText, fill, type CatalogueTexts } from "@/lib/commerce/texts";
import { ProvisionalNote } from "./ProvisionalNote";

/**
 * Ajout rapide d'une pièce (compléter le look, liste d'envies) : taille, délai de fabrication, panier.
 * `retirer` (liste d'envies) : un lien discret pour la retirer, comme dans le tiroir du panier.
 * Le bouton reste noir et actif même sans taille, comme sur la fiche : un clic sans taille place le
 * curseur sur les tailles et le dit sous elles (un bouton grisé ne disait pas ce qui manquait).
 */
export function QuickAdd({ product, compact = false, retirer }: { product: Product; compact?: boolean; retirer?: { label: string; aria: string; onClick: () => void } }) {
  const t = useTexts<CatalogueTexts>("catalogue");
  const { dispatch, busy } = useCart();
  const [variant, setVariant] = useState<Variant | null>(product.variants.length === 1 ? product.variants[0] : null);
  const [oubli, setOubli] = useState(false);
  const tailles = useRef<HTMLDivElement>(null);
  const ajouter = () => {
    if (!variant) {
      setOubli(true);
      tailles.current?.querySelector<HTMLElement>("input")?.focus();
      return;
    }
    void dispatch({ type: "add", variantId: variant.id }, { openAfter: true, announce: fill(t.achat.annonce, { piece: product.title }) });
  };
  return (
    <div className={`quick-add ${compact ? "quick-add--compact" : ""}`}>
      <Link href={`/boutique/${product.handle}`} className="quick-add__media">
        <Media image={product.images[0]} sizes="8rem" />
        <ProvisionalNote image={product.images[0]} />
      </Link>
      <div className="quick-add__body stack">
        <div>
          <Link href={`/boutique/${product.handle}`} className="t-body">
            {product.title}
          </Link>
          <div className="quick-add__meta">
            <Price amount={product.price} />
            <span className="t-note">{fill(t.surDemande.carte, { delai: delaiText(t, product.leadTime) })}</span>
          </div>
        </div>
        <div ref={tailles} className="quick-add__tailles">
          <SizePicker
            product={product}
            value={variant?.id ?? null}
            onChange={(v) => {
              setVariant(v);
              setOubli(false);
            }}
          />
          {/* taille oubliée : dite comme sur la fiche, vide (sans place) le reste du temps */}
          <p className={`${oubli && !variant ? "field__error" : "t-note"} t-left quick-add__oubli`} aria-live="polite">
            {oubli && !variant ? t.taille.manquante : null}
          </p>
        </div>
        <button type="button" className="btn btn--block" disabled={busy} onClick={ajouter}>
          {t.achat.ajouter}
        </button>
        {retirer ? (
          <button type="button" className="link link--quiet quick-add__retirer" aria-label={retirer.aria} onClick={retirer.onClick}>
            {retirer.label}
          </button>
        ) : null}
      </div>
    </div>
  );
}
