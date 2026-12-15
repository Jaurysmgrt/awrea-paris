/**
 * Atelier : faire avancer une commande d'une étape, en un geste. Les étapes se suivent dans l'ordre
 * (« Commande reçue », « En confection », « Prête », « Expédiée », « Livrée ») : chaque passage est
 * daté et envoie à la cliente l'e-mail de l'étape (documents e-mail-commande-…, modifiables dans
 * Atelier › E-mails ; la livraison garde l'e-mail d'arrivée ; gardés dans E-mails › Envoyés tant
 * que l'envoi n'est pas branché). L'expédition est confirmée dans
 * l'Atelier et accepte le numéro de suivi du transporteur, facultatif. Le paiement (« Commande
 * reçue ») vient toujours du paiement de la commande, jamais d'un geste à la main.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/lib/auth/admin";
import { getOrder, setOrderStatus, setOrderTracking, statusLabel } from "@/lib/commerce/orders";
import { nextStage } from "@/lib/customers/order-timeline";
import { recordOrderStage } from "@/lib/store/order-stages";
import { sendOrderStageEmail } from "@/lib/email/commandes";
import { EMAIL_GARDE, envoiBranche } from "@/lib/email/send";
import { marketingProvider } from "@/lib/marketing/provider";
import { markOrderMade } from "@/lib/certificates";
import { onOrderDelivered } from "@/lib/marketing/flows";
import { logAction } from "@/lib/agents/log";
import { CARRIERS } from "@/app/gestion/commandes/_components/transporteurs";
import type { Order } from "@/lib/commerce/types";

const Body = z
  .object({
    etape: z.enum(["in_production", "ready", "shipped", "delivered"]),
    carrier: z.enum(CARRIERS).optional(),
    // numéro de suivi facultatif : vide, ou lettres, chiffres et traits d'union
    tracking: z
      .string()
      .trim()
      .max(40)
      .regex(/^([A-Za-z0-9-]{6,40})?$/)
      .optional(),
  })
  .strict();

export async function POST(req: Request, { params }: { params: Promise<{ number: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Étape inconnue, ou numéro de suivi illisible (six caractères au moins, lettres et chiffres)." }, { status: 400 });
  const order = await getOrder(decodeURIComponent((await params).number));
  if (!order) return NextResponse.json({ error: "Commande introuvable." }, { status: 404 });

  const { etape, carrier, tracking } = parsed.data;
  // une étape à la fois, dans l'ordre : aucune n'est sautée, chaque e-mail part
  const expected = nextStage(order.status);
  if (etape !== expected) {
    return NextResponse.json(
      { error: expected ? `La commande est à l’étape « ${statusLabel[order.status]} » : la suivante est « ${statusLabel[expected]} ».` : `La commande est à l’étape « ${statusLabel[order.status]} » : elle n’avance plus d’ici.` },
      { status: 409 },
    );
  }
  const at = new Date().toISOString();
  let shipping = order.shipping;
  if (etape === "shipped" && tracking) {
    shipping = { ...order.shipping, carrier: carrier ?? "Colissimo", tracking };
    await setOrderTracking(order.id, shipping.carrier!, tracking);
  }
  await setOrderStatus(order.id, etape);
  const stages = await recordOrderStage(order, etape, at);
  const updated: Order = { ...order, status: etape, shipping, stages: { ...order.stages, ...stages }, ...(etape === "delivered" ? { deliveredAt: at } : {}) };
  // la pièce est terminée : la date de confection de son certificat est celle du jour
  if (etape === "ready") await markOrderMade(order, at).catch((e) => console.error("[commandes] certificats", e));

  // e-mail de l'étape à la cliente : un échec d'envoi ne défait jamais le passage d'étape. L'Atelier
  // ne dit « la cliente a reçu l'e-mail » que s'il est vraiment parti (demande du 14/12).
  let issue: "parti" | "garde" | "aucun" | "echec" = "parti";
  try {
    if (etape === "delivered") await onOrderDelivered(updated);
    else if (!(await sendOrderStageEmail(updated, etape))) issue = "aucun";
    // l'e-mail d'arrivée suit les scénarios (Brevo s'il est branché), les autres l'envoi du site
    const branche = envoiBranche() || (etape === "delivered" && marketingProvider === "brevo");
    if (issue === "parti" && !branche) issue = "garde";
  } catch (e) {
    issue = "echec";
    console.error("[commandes] e-mail d'étape", e);
  }
  const suite = { parti: "", garde: ", e-mail gardé, pas encore parti", aucun: ", aucun nouvel e-mail", echec: ", e-mail non envoyé" }[issue];
  await logAction({
    agent: "systeme",
    kind: "order_stage",
    status: issue === "echec" ? "failed" : "done",
    summary: `Commande ${order.number}\u00a0: ${statusLabel[etape]}${etape === "shipped" && tracking ? ` (${shipping.carrier} ${tracking})` : ""}${suite}`,
  });
  const warning = {
    parti: undefined,
    garde: `L’étape est enregistrée. ${EMAIL_GARDE}`,
    aucun: "L’étape est enregistrée. Aucun nouvel e-mail n’est parti\u00a0: il avait déjà été envoyé, ou la commande n’a pas d’adresse e-mail.",
    echec: "L’étape est enregistrée, mais l’e-mail à la cliente n’est pas parti. Vous pouvez lui écrire depuis Messages.",
  }[issue];
  return NextResponse.json({ ok: true, status: etape, mailed: issue === "parti", ...(warning ? { warning } : {}) });
}
