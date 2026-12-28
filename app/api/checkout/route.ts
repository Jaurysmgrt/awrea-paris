/**
 * Commande de la boutique de la Maison : panier relu, livraison et taxes calculées par le site, puis
 * paiement.
 * - Stripe (lib/paiement) : la commande est enregistrée « en attente de paiement », la page de
 *   paiement sécurisée de Stripe s'ouvre (une seule par commande : un double clic ou un nouvel essai
 *   reprend la même) ; la commande devient « reçue » quand Stripe confirme le paiement (webhook signé,
 *   ou retour de la cliente vérifié auprès de Stripe).
 * - Démonstration sans Stripe : paiement d'essai, aucun argent ne bouge.
 * - Boutique réelle sans paiement branché : aucune commande (lib/config/boutique.ts).
 * Chaque pièce est créée sur demande : aucune vérification de stock, le délai annoncé est celui de
 * la pièce la plus longue à faire. Aucune donnée bancaire ne passe par le site.
 */
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { CART_COOKIE, noterCommandeOuverte, oublierCode, readCart } from "@/lib/commerce/cart";
import { assertCanBuy } from "@/lib/drops";
import { getAllProducts } from "@/lib/commerce";
import { fill, type CatalogueTexts, type CommerceTexts } from "@/lib/commerce/texts";
import { getDoc } from "@/lib/edition/read";
import { getOrders, saveOrder } from "@/lib/commerce/orders";
import { kv } from "@/lib/store";
import { sign } from "@/lib/auth/session";
import { commandesOuvertes, paiementEnLigne, stripeEnTest } from "@/lib/config/boutique";
import type { Order } from "@/lib/commerce/types";
import { legalVersions } from "@/content/legal-versions";
import { orderTaxes, ratesFor, shippingPrice as priceOf } from "@/lib/commerce/international";
import { findRelay } from "@/lib/commerce/relays";
import { orderAccessToken } from "@/lib/commerce/order-access";
import { finaliserCommande } from "@/lib/commerce/finalisation";
import { commandeEnLangue } from "@/lib/commerce/langue";
import { avecEvenement, paiementEnAttente } from "@/lib/paiement/types";
import { ouvrirPaiement, paiementNonOuvert } from "@/lib/paiement/suivi";
import { prendreVerrou, rendreVerrou } from "@/lib/store/verrou";
import { CODE_PRIVILEGE, libererPrivilege, partCarteCadeau, privilegePourPanier, reserverPrivilege } from "@/lib/privilege";
import { adressePossedee } from "@/lib/privilege/preuve";
import { prendreCode } from "@/lib/promo";
import { clientStripe } from "@/lib/paiement/stripe";
import { expirerSession } from "@/lib/paiement/stripe-api";
import { rateLimit } from "@/lib/security/rate-limit";
import { siteUrl } from "@/lib/seo/metadata";
import { getLocale } from "@/lib/i18n/server";
import { localizePath } from "@/lib/i18n/routing";
import { trouverVariante } from "@/lib/commerce/couleurs";

export const dynamic = "force-dynamic";

const Body = z.object({
  email: z.email(),
  newsletter: z.boolean().optional(),
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  address1: z.string().min(3).max(160),
  address2: z.string().max(160).optional(),
  zip: z.string().min(2).max(12),
  city: z.string().min(1).max(80),
  country: z.string().length(2),
  phone: z.string().max(30).optional(),
  shippingRateId: z.string(),
  relayId: z.string().max(60).optional(),
  // paiement d'essai seulement : moyens de l'article 4 des CGV officielles (avec Stripe, ils se
  // choisissent sur la page de Stripe)
  paymentMethod: z.enum(["card", "apple-pay", "google-pay", "paypal"]).optional(),
  // mode test : le site ne reçoit jamais de numéro de carte, seulement l'issue simulée
  testOutcome: z.enum(["accepted", "declined", "incomplete"]).optional(),
  acceptTerms: z.literal(true),
  source: z.string().max(40).nullable().optional(),
  // privilège de bienvenue affiché dans le récapitulatif (centimes) : la commande ne passe que si la
  // cliente a vu la remise qui sera retirée
  privilegeAffiche: z.number().int().min(0).max(10_000_000).optional(),
  // réduction du code promo affichée dans le récapitulatif (centimes) : même règle, un code arrêté ou
  // changé entre-temps se dit avant le paiement, jamais sur la page de Stripe
  remiseAffichee: z.number().int().min(0).max(10_000_000).optional(),
  // langue de la page de commande : e-mails qui suivent (confirmation de la lettre), page de Stripe
  langue: z.enum(["fr", "en"]).optional(),
});

const PAYMENT_LABEL = { card: "Carte bancaire", "apple-pay": "Apple Pay", "google-pay": "Google Pay", paypal: "PayPal" } as const;

/** Montant minimal d'un paiement par carte chez Stripe en euros (centimes). */
const MINIMUM_STRIPE = 50;

/**
 * Adresse du site pour les retours de Stripe : celle de la requête seulement si elle est l'une des
 * adresses du site (domaine, déploiement Vercel, poste local) ; sinon le domaine du site. Un en-tête
 * Host forgé ne peut pas envoyer la cliente ailleurs.
 */
function origineDuSite(req: Request): string {
  const demandee = new URL(req.url).origin;
  const vercel = [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL].filter(Boolean).map((h) => `https://${h}`);
  const connues = [siteUrl, ...vercel];
  if (connues.includes(demandee)) return demandee;
  if (!process.env.VERCEL && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(demandee)) return demandee;
  return vercel[0] ?? siteUrl;
}

export async function POST(req: Request) {
  // chaque envoi enregistre une commande et ouvre une page de paiement : quelques-uns par visiteuse
  const limite = await rateLimit(req, "checkout", { limit: 12, windowSeconds: 600 });
  if (limite) return limite;
  const brut: unknown = await req.json().catch(() => null);
  // textes enregistrés avec la commande (remise, lignes de la facture) : en français ; refus et
  // messages à la cliente : dans la langue de sa page (ils s'affichaient en français sous /en, 08/12)
  const langue = (brut as { langue?: unknown } | null)?.langue === "en" ? "en" : "fr";
  const [tCommerce, tPage, tCatalogue] = await Promise.all([
    getDoc<CommerceTexts>("commerce", undefined, { plain: true }),
    getDoc<CommerceTexts>("commerce", langue, { plain: true }),
    getDoc<CatalogueTexts>("catalogue", langue, { plain: true }),
  ]);
  const te = tPage.commande.stripe.erreurs;
  const tr = tPage.commande.refus;
  if (!commandesOuvertes()) return NextResponse.json({ error: te.fermee }, { status: 503 });
  const parsed = Body.safeParse(brut);
  if (!parsed.success) return NextResponse.json({ error: tr.champs }, { status: 400 });
  const d = parsed.data;
  const stripe = paiementEnLigne();
  if (!stripe && !d.paymentMethod) return NextResponse.json({ error: te.moyen }, { status: 400 });

  const cart = await readCart();
  if (!cart.lines.length) return NextResponse.json({ error: tPage.commande.vide }, { status: 400 });
  const blocked = await assertCanBuy(cart.lines.map((l) => l.productHandle));
  if (blocked) return NextResponse.json({ error: blocked }, { status: 403 });

  // livraison : mode proposé pour ce pays, point relais vérifié
  const rate = ratesFor(d.country).find((r) => r.id === d.shippingRateId);
  if (!rate) return NextResponse.json({ error: tr.livraisonPays }, { status: 400 });
  const relay = rate.relay ? findRelay(d.relayId ?? "", d.zip, d.country) : null;
  if (rate.relay && !relay) return NextResponse.json({ error: tPage.commande.relaisManquant }, { status: 400 });
  const tCode = tPage.commande.code;
  if (d.remiseAffichee !== undefined && d.remiseAffichee !== (cart.discount?.amount ?? 0)) {
    // code arrêté, terminé ou épuisé : il quitte le panier, le récapitulatif se relit
    const perdu = !cart.discount && cart.codeSansEffet?.raison !== "minimum";
    if (perdu) await oublierCode();
    return NextResponse.json({ error: perdu ? tCode.fini : tCode.misAJour, panier: "change" }, { status: 409 });
  }
  const merchandise = cart.subtotal - (cart.discount?.amount ?? 0);
  const shippingPrice = priceOf(rate, merchandise);
  // privilège de bienvenue (lib/privilege) : 10 % sur une unité de la pièce la plus chère, retirés
  // d'office pour une adresse à l'inscription confirmée, jamais avec un autre code ; la livraison
  // offerte se juge avant lui (un cadeau ne fait jamais payer la livraison). Seulement pour une
  // adresse prouvée dans ce navigateur (lien de l'e-mail ouvert ici, ou cliente connectée sous cette
  // adresse, lib/privilege/preuve.ts)
  const tp = tPage.commande.privilege;
  const { remise: privilege, raison: sansPrivilege } = await privilegePourPanier(d.email, cart.lines.map((l) => ({ handle: l.productHandle, title: l.title, size: l.size, unitPrice: l.unitPrice, quantity: l.quantity })), {
    code: Boolean(cart.discount),
    preuve: await adressePossedee(d.email),
  });
  if (d.privilegeAffiche !== undefined && d.privilegeAffiche !== (privilege?.montant ?? 0)) {
    // un message juste pour chaque cas : remise apparue, déjà utilisée, expirée, engagée ailleurs
    const message = privilege ? tp.misAJour : sansPrivilege === "utilise" || sansPrivilege === "deja-cliente" ? tp.change : sansPrivilege === "expire" ? tp.expire : sansPrivilege === "occupe" ? tp.occupe : tp.retire;
    return NextResponse.json({ error: message, privilege: "change" }, { status: 409 });
  }
  // taxes : TVA française incluse, ou export avec droits et TVA du pays payés à la commande
  const taxable = merchandise - (privilege?.montant ?? 0) + (cart.gift.wrap ? cart.giftWrapPrice : 0);
  const { taxes, total: gross } = orderTaxes(d.country, taxable, shippingPrice);
  // carte cadeau d'essai : jamais plus que ce qui reste dû pour les pièces une fois la remise retirée
  const carte = cart.giftCard ? { ...cart.giftCard, amount: partCarteCadeau(cart.giftCard.amount, taxable) } : null;

  // paiement d'essai : carte de test refusée
  if (!stripe && d.paymentMethod === "card") {
    if (d.testOutcome === "declined") return NextResponse.json({ error: tr.carteRefusee }, { status: 402 });
    if (d.testOutcome !== "accepted") return NextResponse.json({ error: tr.carteIncomplete }, { status: 400 });
  }

  // pièces créées sur demande : aucune vérification de stock, seulement que la pièce existe encore
  // (textes et modèles de délai des documents « commerce » et « catalogue », sans marques d'édition)
  const products = await getAllProducts();
  const lines: Order["lines"] = [];
  for (const l of cart.lines) {
    const trouvee = trouverVariante(products, l.variantId);
    const p = trouvee?.p.handle === l.productHandle ? trouvee.p : undefined;
    const v = p ? trouvee!.v : undefined;
    if (!p || !v) return NextResponse.json({ error: fill(tPage.commande.plusProposee, { piece: l.title }) }, { status: 409 });
    lines.push({ title: p.title, size: v.size, ...(trouvee!.couleur ? { color: trouvee!.couleur } : {}), quantity: l.quantity, unitPrice: p.price, handle: p.handle });
  }

  const total = Math.max(0, gross - (carte?.amount ?? 0));
  // langue de la page de commande (les routes d'API sont en français par défaut)
  const locale = d.langue ?? (await getLocale());
  const address = { firstName: d.firstName, lastName: d.lastName, line1: d.address1, line2: d.address2, postalCode: d.zip, city: d.city, country: d.country, phone: d.phone };

  // Stripe : la même commande (même panier, même adresse, même livraison) ne s'enregistre qu'une
  // fois ; tant que sa page de paiement est valable, un nouvel essai la reprend
  const empreinte = createHash("sha256")
    .update(JSON.stringify({ l: cart.lines.map((l) => [l.variantId, l.quantity]), total, e: d.email.toLowerCase(), address, r: rate.id, p: relay?.id ?? null, g: cart.gift, c: [cart.discount?.code ?? null, cart.giftCard?.code ?? null, privilege ? CODE_PRIVILEGE : null] }))
    .digest("hex")
    .slice(0, 32);
  // la commande enregistrée, puis la page de paiement Stripe ou le paiement d'essai
  const enregistrer = async (): Promise<Response> => {
    const id = `o-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    // privilège réservé pour cette commande avant tout : deux paiements ne l'utilisent jamais tous
    // les deux (une page de paiement plus ancienne encore ouverte est fermée chez Stripe)
    const fermerPage = async (autre: Order) => {
      const client = clientStripe();
      return Boolean(client && autre.payment?.session && (await expirerSession(client, autre.payment.session)));
    };
    if (privilege) {
      const r = await reserverPrivilege(d.email, id, fermerPage);
      if (!r.ok) return NextResponse.json({ error: r.raison === "occupe" ? tp.occupe : r.raison === "utilise" ? tp.change : r.raison === "expire" ? tp.expire : tp.retire, privilege: "change" }, { status: 409 });
    }
    // numéro de commande unique, même pour deux commandes passées au même instant
    let n = 1031 + (await getOrders()).length;
    while ((await kv.incr(`commandes:numero:${n}`, 60 * 60 * 24 * 365 * 20)) !== 1) n++;
    const at = new Date().toISOString();
    const order: Order = {
      id,
      number: `AW-${n}`,
      createdAt: at,
      email: d.email,
      name: `${d.firstName} ${d.lastName.charAt(0)}.`,
      // essai : commande reçue aussitôt ; Stripe : en attente jusqu'à la confirmation du paiement
      status: stripe ? "pending" : "paid",
      lines,
      total,
      shipping: {
        method: rate.label,
        price: shippingPrice,
        country: d.country,
        ...(relay ? { relay: { id: relay.id, name: relay.name, address: relay.address } } : {}),
        ...(rate.pickup ? { pickup: true } : {}),
      },
      address,
      taxes,
      ...(cart.discount ? { discount: cart.discount } : {}),
      // privilège : une ligne « Privilège de bienvenue, 10 % sur … » (facture, e-mail, paiement)
      ...(privilege
        ? {
            discount: { code: CODE_PRIVILEGE, label: fill(tCommerce.commande.privilege.ligne, { piece: privilege.titre }), amount: privilege.montant },
            privilege: { handle: privilege.handle, title: privilege.titre, size: privilege.taille as Order["lines"][number]["size"], amount: privilege.montant },
          }
        : {}),
      ...(carte ? { giftCard: carte } : {}),
      locale,
      gift: cart.gift.wrap ? cart.gift : undefined,
      paymentMethod: stripe ? "Stripe" : PAYMENT_LABEL[d.paymentMethod!],
      source: d.source ?? null,
      consents: { cgvVersion: legalVersions.cgv, acceptedAt: at, newsletter: Boolean(d.newsletter) },
      payment: stripe
        ? { ...paiementEnAttente("stripe", total, stripeEnTest()), empreinte }
        : avecEvenement({ ...paiementEnAttente("essai", total), statut: "reussi" }, { at, type: "essai", resume: `Paiement d’essai accepté (${PAYMENT_LABEL[d.paymentMethod!]}), aucun argent ne bouge` }),
    };
    const token = sign({ n: order.number }, 60 * 60 * 24 * 7);

    // code promo (lib/promo) : la commande s'enregistre en prenant une utilisation, jugée à cet instant
    // (limite du code, une fois par adresse e-mail) ; refusé, il quitte le panier et la cliente le sait
    if (order.discount?.promo) {
      const r = await prendreCode(order.discount.code, d.email, fermerPage, () => saveOrder(order));
      if (!r.ok) {
        const garde = r.raison === "occupe";
        if (!garde) await oublierCode();
        return NextResponse.json({ error: garde ? tCode.occupe : r.raison === "dejaServi" ? tCode.dejaServi : tCode.fini, panier: "change" }, { status: 409 });
      }
    } else if (stripe) await saveOrder(order);

    if (stripe) {
      await noterCommandeOuverte(order.id);
      const origine = origineDuSite(req);
      // lignes de la page de Stripe : vues par la cliente, dans la langue de sa page
      const ts = tPage.commande.stripe;
      try {
        const url = await ouvrirPaiement(await commandeEnLangue(order, locale), {
          locale,
          retour: `${origine}${localizePath(`/commande/confirmation?n=${encodeURIComponent(order.number)}&t=${encodeURIComponent(token)}`, locale)}&s={CHECKOUT_SESSION_ID}`,
          abandon: `${origine}${localizePath("/commande?paiement=annule", locale)}`,
          libelles: { commande: ts.ligneCommande, livraison: ts.ligneLivraison, emballage: tPage.panier.emballage, taille: ts.ligneTaille, couleurs: tCatalogue.couleurs },
        });
        return NextResponse.json({ ok: true, redirect: url });
      } catch (e) {
        console.error("[checkout] ouverture du paiement Stripe", e);
        await paiementNonOuvert(order, e instanceof Error ? e.message : String(e));
        if (privilege) await libererPrivilege(d.email, order.id).catch((x) => console.error("[checkout] privilège", x));
        return NextResponse.json({ error: te.ouverture }, { status: 502 });
      }
    }

    // paiement d'essai : la commande est reçue aussitôt, le panier vidé
    (await cookies()).delete(CART_COOKIE);
    // une étape en échec (facture, e-mail) n'empêche pas la commande d'être reçue : elle est consignée
    await finaliserCommande(order).catch((e) => console.error("[checkout] finalisation", e));
    return NextResponse.json({ ok: true, number: order.number, token, access: orderAccessToken(order) });
  };

  if (!stripe) return enregistrer();
  // un paiement en ligne a un minimum : la commande n'est pas enregistrée en dessous
  if (total < MINIMUM_STRIPE) return NextResponse.json({ error: te.montantMinimum }, { status: 400 });
  // deux envois simultanés de la même commande (double clic, deux onglets) : un seul passe
  const jeton = await prendreVerrou(`commande:${empreinte}`, 30_000);
  if (!jeton) return NextResponse.json({ error: te.enCours }, { status: 409 });
  try {
    const enCours = (await getOrders()).find((o) => o.status === "pending" && o.payment?.empreinte === empreinte && o.payment.statut === "en-attente" && o.payment.url && Date.parse(o.payment.expireLe ?? "") > Date.now() + 2 * 60_000);
    if (enCours?.payment?.url) {
      await noterCommandeOuverte(enCours.id);
      return NextResponse.json({ ok: true, redirect: enCours.payment.url });
    }
    return await enregistrer();
  } finally {
    await rendreVerrou(`commande:${empreinte}`, jeton);
  }
}
