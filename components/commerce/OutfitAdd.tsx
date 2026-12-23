"use client";
import { useEffect, useRef, useState } from "react";
import type { Product, Variant } from "@/lib/commerce/types";
import { tailleDuCompte } from "@/lib/commerce/tailles-compte";
import { useCart } from "./CartProvider";
import { SizePicker } from "./SizePicker";
import { appelerTailles } from "./useTaille";
import { Price } from "@/components/ui/Price";
import { useTexts } from "@/components/content/Texts";
import { useLocale } from "@/components/providers/LocaleProvider";
import { formatPrice } from "@/lib/format";
import { fill, type CatalogueTexts } from "@/lib/commerce/texts";

/**
 * Silhouette achetable en un geste : une taille par pièce, puis tout au panier. Les pièces sont
 * créées sur demande : toutes se commandent, la silhouette entière part quand la dernière est prête.
 * Le bouton reste noir et actif : tant qu'une taille manque, il appelle celles de la première pièce
 * sans taille, puis de la suivante ; la dernière taille touchée ajoute aussitôt la silhouette
 * (même geste que la fiche, useTaille).
 */
export function OutfitAdd({ title, products }: { title: string; products: Product[] }) {
  const t = useTexts<CatalogueTexts>("catalogue");
  const locale = useLocale();
  const { dispatch, busy } = useCart();
  type Choix = Record<string, Variant | undefined>;
  const [choix, setChoix] = useState<Choix>(() => Object.fromEntries(products.map((p) => [p.handle, p.variants.length === 1 ? p.variants[0] : undefined])));
  const pieces = products.filter((p) => p.variants.length > 0);
  const manquante = (c: Choix) => pieces.find((p) => !c[p.handle]);
  const ready = pieces.length > 0 && !manquante(choix);
  const total = pieces.reduce((s, p) => s + p.price, 0);
  const [oubli, setOubli] = useState<{ piece: string; auDoigt: boolean } | null>(null);
  const liste = useRef<HTMLUListElement>(null);
  const touchees = useRef(new Set<string>());

  // cliente connectée : ses tailles habituelles, sans remplacer celles qu'elle vient de toucher
  useEffect(() => {
    let present = true;
    for (const p of products)
      void tailleDuCompte(p).then((v) => {
        if (present && v && !touchees.current.has(p.handle)) setChoix((c) => ({ ...c, [p.handle]: v }));
      });
    return () => {
      present = false;
    };
  }, [products]);

  const ajouter = (c: Choix, auDoigt: boolean) => {
    if (busy) return;
    const manque = manquante(c);
    if (manque) {
      setOubli({ piece: manque.handle, auDoigt });
      appelerTailles(liste.current?.querySelector<HTMLElement>(`[data-piece="${manque.handle}"]`));
      return;
    }
    setOubli(null);
    void dispatch({ type: "addMany", variantIds: pieces.map((p) => c[p.handle]!.id) }, { openAfter: true, announce: fill(t.silhouette.annonce, { titre: title }) });
  };
  const choisir = (p: Product, v: Variant, auDoigt: boolean) => {
    touchees.current.add(p.handle);
    const suite = { ...choix, [p.handle]: v };
    setChoix(suite);
    if (oubli?.auDoigt && auDoigt) ajouter(suite, true);
    else setOubli(null);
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
            <SizePicker product={p} value={choix[p.handle]?.id ?? null} onChange={(v, auDoigt) => choisir(p, v, auDoigt)} legend={fill(t.taille.legendePiece, { piece: p.title })} />
            <p className="field__error taille-oubliee t-left quick-add__oubli" aria-live="polite">
              {oubli?.piece === p.handle ? (oubli.auDoigt ? t.silhouette.choisirPourAjouter : t.taille.manquante) : null}
            </p>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn--solid btn--block" aria-busy={busy || undefined} onClick={(e) => ajouter(choix, e.detail > 0)}>
        {ready ? fill(t.silhouette.ajouter, { total: formatPrice(total, locale) }) : t.silhouette.choisir}
      </button>
    </div>
  );
}
