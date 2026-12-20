/**
 * Événements temps réel transmis aux agents (sans attendre leur passage planifié).
 * Ici : une commande vient d'être passée → elle est consignée pour l'agent « Commandes et
 * confection », qui suivra sa confection dans le délai annoncé. Les pièces sont créées sur demande,
 * sans stock : il n'y a aucune rupture à surveiller.
 */
import type { Order } from "@/lib/commerce/types";
import { logAction } from "./log";
import { tailleEtCouleurFr } from "@/lib/commerce/couleurs";

export async function onOrderCreated(order: Order) {
  await logAction({
    agent: "commandes-confection",
    kind: "commande",
    status: "info",
    summary: `Nouvelle commande ${order.number} : ${order.lines.map((l) => `${l.title} (${tailleEtCouleurFr(l.size, l.color)})`).join(", ")}`,
    target: { type: "order", id: order.id, label: order.number },
  });
}
