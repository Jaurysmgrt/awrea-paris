import { shop } from "@/content/settings";
import { fill, type CommerceTexts } from "@/lib/commerce/texts";
import type { Order } from "@/lib/commerce/types";
import type { Locale } from "@/lib/i18n/routing";
import { formatPrice } from "@/lib/format";

/**
 * Montants d'une commande passée, ligne à ligne comme son récapitulatif au moment de payer : remise
 * (sans prix barré), emballage cadeau, carte cadeau, livraison, droits et taxes, total. Partagés par
 * la confirmation et le suivi, où des lignes manquaient et le total ne se retrouvait pas (visite de
 * la cliente mystère du 08/12). Le prix de l'emballage est celui des réglages, comme sur la facture.
 */
export function OrderTotals({ order, t, locale }: { order: Order; t: CommerceTexts; locale: Locale }) {
  const exp = order.taxes?.export;
  return (
    <dl className="totals">
      {order.discount?.amount ? (
        <div className={order.privilege ? "totals__privilege" : undefined}>
          <dt>{order.discount.label}</dt>
          <dd>− {formatPrice(order.discount.amount, locale)}</dd>
        </div>
      ) : null}
      {order.gift?.wrap ? (
        <div>
          <dt>{t.panier.emballage}</dt>
          <dd>{formatPrice(shop.giftWrapPrice, locale)}</dd>
        </div>
      ) : null}
      {order.giftCard?.amount ? (
        <div>
          <dt>{t.panier.carteCadeau}</dt>
          <dd>− {formatPrice(order.giftCard.amount, locale)}</dd>
        </div>
      ) : null}
      <div>
        <dt>{fill(t.confirmation.livraison, { mode: order.shipping.method })}</dt>
        <dd>{order.shipping.price ? formatPrice(order.shipping.price, locale) : t.confirmation.offerte}</dd>
      </div>
      {exp ? (
        <div>
          <dt>{t.commande.droitsEtTaxes}</dt>
          <dd>{formatPrice(exp.duty + exp.importVat, locale)}</dd>
        </div>
      ) : null}
      <div className="totals__total">
        <dt>{exp ? t.commande.totalTaxes : t.confirmation.total}</dt>
        <dd>{formatPrice(order.total, locale)}</dd>
      </div>
    </dl>
  );
}
