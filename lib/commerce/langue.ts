/**
 * Un panier ou une commande montrés dans la langue de la cliente.
 *
 * Paniers et commandes s'enregistrent en français : l'Atelier, les factures et la comptabilité les
 * lisent ainsi. Ce que la cliente lit suit sa langue (pages sous /en, e-mails d'une commande passée
 * en anglais, page de paiement Stripe) :
 * - le nom de chaque pièce et la description de sa photo (document « catalogue-pieces ») ;
 * - le mode de livraison et la ligne du privilège de bienvenue (document « commerce ») ;
 * - l'étape d'une commande (document « suivi-commande », `statuts`, lu par chaque page).
 * Sans traduction, le texte français reste. En français, rien ne change : le panier ou la
 * commande sont rendus tels quels.
 *
 * La version anglaise d'une commande gardait le français (« Le top Kira », « Colissimo suivi en
 * France », e-mail « Votre commande est reçue ») : cliente mystère du 08/12.
 */
import "server-only";
import { shop } from "@/content/settings";
import { catalogueTranslations } from "@/lib/commerce";
import { pieceImage, pieceTitle } from "@/lib/commerce/translations";
import { libelleRemise } from "@/lib/commerce/cart";
import { fill, type CommerceTexts } from "@/lib/commerce/texts";
import { getDoc } from "@/lib/edition/read";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/routing";
import type { Cart, Order, Remise } from "@/lib/commerce/types";

type TextesModes = Pick<CommerceTexts["commande"], "modes">;

/** Identifiant du mode de livraison d'une commande, qui garde le nom des réglages de la boutique. */
export const modeDeCommande = (method: string): string | undefined => shop.shippingRates.find((r) => r.label === method)?.id;

/** Nom d'un mode de livraison dans la langue d'un document « commerce » ; à défaut, celui des réglages. */
export function nomDuMode(id: string | undefined, t: TextesModes, repli: string): string {
  const nom = id ? (t.modes as Record<string, string | undefined>)[id] : undefined;
  return nom?.trim() ? nom : repli;
}

/** La ligne d'un code promo se récrit dans la langue ; un code d'essai garde son libellé. */
const remiseEnLangue = (d: Remise, t: CommerceTexts): Remise => (d.promo ? { ...d, label: libelleRemise(t.panier, d.code, d.promo.taux) } : d);

/** Le panier dans une langue : nom et photo de chaque pièce, ligne du code promo. */
export async function panierEnLangue(panier: Cart, locale: Locale): Promise<Cart> {
  if (locale === DEFAULT_LOCALE || !panier.lines.length) return panier;
  const doc = await catalogueTranslations(locale);
  const cart = panier.discount?.promo ? { ...panier, discount: remiseEnLangue(panier.discount, await getDoc<CommerceTexts>("commerce", locale, { plain: true })) } : panier;
  if (!doc) return cart;
  return { ...cart, lines: cart.lines.map((l) => ({ ...l, title: pieceTitle(doc, l.productHandle, l.title), image: pieceImage(doc, l.productHandle, l.image) })) };
}

/** Une commande dans une langue : noms des pièces, mode de livraison, privilège de bienvenue. */
export async function commandeEnLangue(order: Order, locale: Locale): Promise<Order> {
  if (locale === DEFAULT_LOCALE) return order;
  const [doc, t] = await Promise.all([catalogueTranslations(locale), getDoc<CommerceTexts>("commerce", locale, { plain: true })]);
  const titre = (handle: string, nom: string) => pieceTitle(doc, handle, nom);
  const privilege = order.privilege ? { ...order.privilege, title: titre(order.privilege.handle, order.privilege.title) } : undefined;
  return {
    ...order,
    lines: order.lines.map((l) => ({ ...l, title: titre(l.handle, l.title) })),
    shipping: { ...order.shipping, method: nomDuMode(modeDeCommande(order.shipping.method), t.commande, order.shipping.method) },
    ...(privilege ? { privilege } : {}),
    // la ligne du privilège et celle d'un code promo se récrivent dans la langue
    ...(order.discount ? { discount: privilege ? { ...order.discount, label: fill(t.commande.privilege.ligne, { piece: privilege.title }) } : remiseEnLangue(order.discount, t) } : {}),
  };
}

/** Langue d'une commande (e-mails qui la suivent) : celle de la page où elle a été passée. */
export const langueDe = (order: Pick<Order, "locale">): Locale => order.locale ?? DEFAULT_LOCALE;
