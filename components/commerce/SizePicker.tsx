"use client";
import { useId, useRef } from "react";
import type { Product, Variant } from "@/lib/commerce/types";
import { useTexts } from "@/components/content/Texts";
import type { CatalogueTexts } from "@/lib/commerce/texts";

/**
 * Choix de la taille. Chaque pièce est créée sur demande : toutes les tailles proposées se
 * commandent, aucune n'est épuisée ni barrée. `onChange` dit si la taille a été touchée (souris ou
 * doigt) : au clavier, les flèches ne font que parcourir les tailles.
 */
export function SizePicker({ product, value, onChange, legend }: { product: Pick<Product, "variants">; value: string | null; onChange: (v: Variant, auDoigt: boolean) => void; legend?: string }) {
  const t = useTexts<CatalogueTexts>("catalogue");
  const name = useId();
  const auDoigt = useRef(false);
  return (
    <fieldset
      className="size-picker"
      onPointerDown={() => {
        auDoigt.current = true;
      }}
      onKeyDown={() => {
        auDoigt.current = false;
      }}
    >
      <legend className="field__label">{legend ?? t.taille.legende}</legend>
      <div className="size-picker__options">
        {product.variants.map((v) => (
          <label key={v.id} className="chip">
            <input type="radio" name={name} value={v.id} checked={value === v.id} onChange={() => onChange(v, auDoigt.current)} />
            <span>{v.size === "TU" ? t.taille.unique : v.size}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
