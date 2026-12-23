"use client";
import Link from "@/components/ui/Link";
import type { Product } from "@/lib/commerce/types";
import { useCart } from "./CartProvider";
import { useTaille } from "./useTaille";
import { SizePicker } from "./SizePicker";
import { Media } from "@/components/ui/Media";
import { Price } from "@/components/ui/Price";
import { useTexts } from "@/components/content/Texts";
import { delaiText, fill, type CatalogueTexts } from "@/lib/commerce/texts";

/**
 * Ajout rapide d'une pièce (compléter le look, liste d'envies) : taille, délai de fabrication, panier.
 * `retirer` (liste d'envies) : un lien discret pour la retirer, comme dans le tiroir du panier.
 * Le bouton reste noir et actif même sans taille, comme sur la fiche : un clic sans taille appelle les
 * tailles, et la taille touchée ajoute aussitôt la pièce (useTaille).
 */
export function QuickAdd({ product, compact = false, retirer }: { product: Product; compact?: boolean; retirer?: { label: string; aria: string; onClick: () => void } }) {
  const t = useTexts<CatalogueTexts>("catalogue");
  const { dispatch, busy } = useCart();
  const { variant, oubli, zone, choisir, demander } = useTaille(product, (v) => {
    if (!busy) void dispatch({ type: "add", variantId: v.id }, { openAfter: true, announce: fill(t.achat.annonce, { piece: product.title }) });
  });
  return (
    <div className={`quick-add ${compact ? "quick-add--compact" : ""}`}>
      <Link href={`/boutique/${product.handle}`} className="quick-add__media">
        <Media image={product.images[0]} sizes="8rem" />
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
        <div ref={zone} className="quick-add__tailles">
          <SizePicker product={product} value={variant?.id ?? null} onChange={choisir} />
          {/* taille oubliée : dite comme sur la fiche, vide (sans place) le reste du temps */}
          <p className="field__error taille-oubliee t-left quick-add__oubli" aria-live="polite">
            {oubli && !variant ? (oubli === "ajout" ? t.taille.choisirPourAjouter : t.taille.manquante) : null}
          </p>
        </div>
        <button type="button" className="btn btn--block" aria-busy={busy || undefined} onClick={(e) => demander(e.detail > 0)}>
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
