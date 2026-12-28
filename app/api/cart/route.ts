import { NextResponse, after } from "next/server";
import { z } from "zod";
import { applyCartAction, CartError, readCart } from "@/lib/commerce/cart";
import { getCustomerSession } from "@/lib/auth/customer";
import { saveCartSnapshot } from "@/lib/customers";
import { getAllProducts } from "@/lib/commerce";
import { assertCanBuy } from "@/lib/drops";
import { getDoc } from "@/lib/edition/read";
import { fill, type CommerceTexts } from "@/lib/commerce/texts";
import { INTL_LOCALE, type Locale } from "@/lib/i18n/routing";
import { panierEnLangue } from "@/lib/commerce/langue";
import { trouverVariante } from "@/lib/commerce/couleurs";
import { formatPrice } from "@/lib/format";
import { rateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Quantités : la limite de dix pièces identiques se juge dans le panier, qui dit la phrase de la
 * Maison ; le schéma ne refuse que l'absurde (une onzième pièce donnait un message technique, 08/12).
 */
const QUANTITE = z.number().int().max(99);

const Action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("add"), variantId: z.string().min(1), quantity: QUANTITE.min(1).optional() }),
  z.object({ type: z.literal("addMany"), variantIds: z.array(z.string().min(1)).min(1).max(10) }),
  z.object({ type: z.literal("update"), lineId: z.string().min(1), quantity: QUANTITE.min(0) }),
  z.object({ type: z.literal("remove"), lineId: z.string().min(1) }),
  z.object({ type: z.literal("discount"), code: z.string().max(60) }),
  z.object({ type: z.literal("giftCard"), code: z.string().max(60) }),
  z.object({ type: z.literal("gift"), wrap: z.boolean(), message: z.string().max(300), hidePrices: z.boolean().optional(), deliveryDate: z.string().max(10).nullable().optional() }),
  z.object({ type: z.literal("clear") }),
]);

/** Langue de la page (?langue=en, posé par le panier) : les routes d'API sont en français par défaut. */
const langueDe = (req: Request): Locale => (new URL(req.url).searchParams.get("langue") === "en" ? "en" : "fr");

export async function GET(req: Request) {
  // noms des pièces dans la langue de la page (le panier garde le français)
  return NextResponse.json({ cart: await panierEnLangue(await readCart(), langueDe(req)) });
}

export async function POST(req: Request) {
  const locale = langueDe(req);
  const lu = async () => panierEnLangue(await readCart(), locale);
  const t = (await getDoc<CommerceTexts>("commerce", locale, { plain: true })).panier;
  const parsed = Action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: t.erreur }, { status: 400 });
  // avant-premières : une pièce pas encore dévoilée ne se commande qu'avec le lien de l'avant-première
  // ou le mot de passe d'une présentation privée
  const action = parsed.data;
  if (action.type === "add" || action.type === "addMany") {
    const ids = action.type === "add" ? [action.variantId] : action.variantIds;
    const products = await getAllProducts();
    const handles = ids.map((id) => trouverVariante(products, id)?.p.handle).filter((h): h is string => Boolean(h));
    const blocked = await assertCanBuy(handles);
    if (blocked) return NextResponse.json({ error: blocked, cart: await lu() }, { status: 403 });
  }
  // un code ne se devine pas à force d'essais
  if (action.type === "discount" && action.code.trim()) {
    const limite = await rateLimit(req, "code-promo", { limit: 15, windowSeconds: 600 }, t.refus.codeEssais);
    if (limite) return limite;
  }
  try {
    const cart = await applyCartAction(parsed.data);
    // cliente connectée ayant accepté la personnalisation : panier mémorisé pour une éventuelle relance
    after(async () => {
      const session = await getCustomerSession().catch(() => null);
      if (!session) return;
      await saveCartSnapshot(
        session,
        cart.lines.map((l) => ({ handle: l.productHandle, title: l.title, size: l.size, ...(l.color ? { color: l.color } : {}), quantity: l.quantity, unitPrice: l.unitPrice })),
        cart.subtotal,
      ).catch((e) => console.error("[cart] relance", e));
    });
    return NextResponse.json({ cart: await panierEnLangue(cart, locale) });
  } catch (e) {
    const message = e instanceof CartError ? refus(t, e, locale) : t.erreur;
    if (!(e instanceof CartError)) console.error("[cart]", e);
    return NextResponse.json({ error: message, cart: await lu() }, { status: 422 });
  }
}

/** Phrase d'un refus du panier, dans la langue de la page (dates écrites « 12 janvier », « 12 January »). */
function refus(t: CommerceTexts["panier"], e: CartError, locale: Locale): string {
  const valeurs = { ...e.valeurs };
  if (e.cle === "dateTot" && typeof valeurs.date === "string") {
    valeurs.date = new Date(valeurs.date).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", timeZone: "UTC" });
  }
  if (typeof valeurs.minimum === "number") valeurs.minimum = formatPrice(valeurs.minimum, locale);
  return fill(t.refus[e.cle], valeurs);
}
