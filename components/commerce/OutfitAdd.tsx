"use client";
import { useRef, useState } from "react";
import type { Product, Variant } from "@/lib/commerce/types";
import { useCart } from "./CartProvider";
import { SizePicker } from "./SizePicker";
import { Price } from "@/components/ui/Price";
import { useTexts } from "@/components/content/Texts";
import { useLocale } from "@/components/providers/LocaleProvider";
import { formatPrice } from "@/lib/format";
import { fill, type CatalogueTexts } from "@/lib/commerce/texts";

/**
 * Silhouette achetable en un geste : une taille par pièce, puis tout au panier. Les pièces sont
 * créées sur demande : toutes se commandent, la silhouette entière part quand la dernière est prête.
 * Le bouton reste noir et actif : tant qu'une taille manque, il mène à la première pièce sans taille
 * et le dit sous elle (un bouton grisé ne disait pas laquelle).
 */
export function OutfitAdd({ title, products }: { title: string; products: Product[] }) {
  const t = useTexts<CatalogueTexts>("catalogue");
  const locale = useLocale();
  const { dispatch, busy } = useCart();
  const [sizes, setSizes] = useState<Record<string, Variant | undefined>>(() =>
    Object.fromEntries(products.map((p) => [p.handle, p.variants.length === 1 ? p.variants[0] : undefined])),
  );
  const pieces = products.filter((p) => p.variants.length > 0);
  const ready = pieces.length > 0 && pieces.every((p) => sizes[p.handle]);
  const total = pieces.reduce((s, p) => s + p.price, 0);
  const [oubli, setOubli] = useState<string | null>(null);
  const liste = useRef<HTMLUListElement>(null);
  const ajouter = () => {
    const manque = pieces.find((p) => !sizes[p.handle]);
    if (manque) {
      setOubli(manque.handle);
      liste.current?.querySelector<HTMLElement>(`[data-piece="${manque.handle}"] input`)?.focus();
      return;
    }
    void dispatch(
      { type: "addMany", variantIds: pieces.map((p) => sizes[p.handle]!.id) },
      { openAfter: true, announce: fill(t.silhouette.annonce, { titre: title }) },
    );
  };

  return (
    <div className="outfit stack-m">
      <ul ref={liste} className="outfit__list">
        {pieces.map((p) => (
          <li key={p.handle} className="outfit__item" data-piece={p.handle}>
            <div className="outfit__head">
              <span className="t-body">{p.title}</span>
              <Price amount={p.price} />
            </div>
            <SizePicker
              product={p}
              value={sizes[p.handle]?.id ?? null}
              onChange={(v) => {
                setSizes((s) => ({ ...s, [p.handle]: v }));
                setOubli(null);
              }}
              legend={fill(t.taille.legendePiece, { piece: p.title })}
            />
            <p className={`${oubli === p.handle ? "field__error" : "t-note"} t-left quick-add__oubli`} aria-live="polite">
              {oubli === p.handle ? t.taille.manquante : null}
            </p>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn--solid btn--block" disabled={busy} onClick={ajouter}>
        {ready ? fill(t.silhouette.ajouter, { total: formatPrice(total, locale) }) : t.silhouette.choisir}
      </button>
    </div>
  );
}
