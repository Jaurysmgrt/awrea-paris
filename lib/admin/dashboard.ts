/**
 * Centre de pilotage de l'Atelier (brief de la créatrice du 03/11 et du 07/11) : les chiffres et les
 * priorités de la Vue d'ensemble, calculés ici sans rien inventer, à partir des seules données
 * réelles passées en paramètre. Fonctions pures (aucun accès au stockage ni au réseau) : la même
 * logique servira à AWREA ASSISTANT (« Combien ai-je gagné ce mois-ci ? », « Quelles sont les trois
 * choses à faire aujourd'hui ? ») et se teste seule (tests/unit/atelier-pilotage.test.ts).
 *
 * Dates : les mois et les jours sont ceux de Paris, quel que soit le fuseau du serveur.
 */
import type { Order } from "@/lib/commerce/types";

const DAY = 24 * 60 * 60 * 1000;
const PARIS = "Europe/Paris";

/** « 2026-11 » : le mois de Paris d'une date. */
export function parisMonthKey(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: PARIS, year: "numeric", month: "2-digit" }).formatToParts(d);
  return `${parts.find((p) => p.type === "year")!.value}-${parts.find((p) => p.type === "month")!.value}`;
}

/** Jour du mois à Paris (1 à 31). */
export function parisDayOfMonth(d: Date): number {
  return Number(new Intl.DateTimeFormat("en-CA", { timeZone: PARIS, day: "numeric" }).format(d));
}

/** Mois précédent : « 2026-11 » → « 2026-10 », « 2026-01 » → « 2025-12 ». */
export function previousMonthKey(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/**
 * Une commande compte dans le chiffre d'affaires une fois payée, tant qu'elle n'est ni remboursée ni
 * en attente (paiement à vérifier, ou annulée sans remboursement : la Maison contacte la cliente).
 * Un retour en cours reste une vente jusqu'au remboursement.
 */
export const isSale = (o: Pick<Order, "status">) => o.status !== "pending" && o.status !== "refunded" && o.status !== "blocked";

/** « de novembre », « d’avril », « d’Inès » : l'élision devant une voyelle ou un h muet. */
export function de(mot: string): string {
  return /^[aeiouyhàâäéèêëîïôöûüœ]/i.test(mot.trim()) ? `d’${mot.trim()}` : `de ${mot.trim()}`;
}

export interface MonthRevenue {
  /** ventes du 1er du mois à aujourd'hui (Paris) */
  amount: number;
  count: number;
  /** mêmes jours du mois précédent, pour comparer à date égale */
  previousAmount: number;
  previousCount: number;
}

/** Chiffre d'affaires du mois en cours, comparé aux mêmes jours du mois précédent. */
export function monthRevenue(orders: Pick<Order, "status" | "total" | "createdAt">[], now: Date): MonthRevenue {
  const key = parisMonthKey(now);
  const prev = previousMonthKey(key);
  const today = parisDayOfMonth(now);
  const out: MonthRevenue = { amount: 0, count: 0, previousAmount: 0, previousCount: 0 };
  for (const o of orders) {
    if (!isSale(o)) continue;
    const d = new Date(o.createdAt);
    const k = parisMonthKey(d);
    if (k === key) {
      out.amount += o.total;
      out.count++;
    } else if (k === prev && parisDayOfMonth(d) <= today) {
      out.previousAmount += o.total;
      out.previousCount++;
    }
  }
  return out;
}

/** Évolution en pour cent, ou null quand il n'y a rien à comparer. */
export function evolution(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Commandes qui attendent un geste de la Maison : reçues (à mettre en confection) et prêtes (à expédier). */
export function ordersToHandle<T extends Pick<Order, "status">>(orders: T[]): { received: T[]; ready: T[] } {
  return { received: orders.filter((o) => o.status === "paid"), ready: orders.filter((o) => o.status === "ready") };
}

/** Les dernières commandes payées ou en attente de paiement, les plus récentes d'abord. */
export function latestOrders<T extends Pick<Order, "createdAt">>(orders: T[], n = 5): T[] {
  return [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, n);
}

/** Pièces les plus vendues sur la période (quantités), hors commandes non payées ou remboursées. */
export function topSold(orders: Pick<Order, "status" | "createdAt" | "lines">[], now: Date, days = 90, n = 3): { handle: string; title: string; quantity: number }[] {
  const since = now.getTime() - days * DAY;
  const byHandle = new Map<string, { handle: string; title: string; quantity: number }>();
  for (const o of orders) {
    if (!isSale(o) || new Date(o.createdAt).getTime() < since) continue;
    for (const l of o.lines) {
      const e = byHandle.get(l.handle) ?? { handle: l.handle, title: l.title, quantity: 0 };
      e.quantity += l.quantity;
      byHandle.set(l.handle, e);
    }
  }
  return [...byHandle.values()].sort((a, b) => b.quantity - a.quantity || a.title.localeCompare(b.title, "fr")).slice(0, n);
}

/** Clientes arrivées sur la période (première commande ou création du compte). */
export function newCustomers<T extends { createdAt: string }>(customers: T[], now: Date, days = 30): T[] {
  const since = now.getTime() - days * DAY;
  return customers.filter((c) => new Date(c.createdAt).getTime() >= since);
}

/** « 1 message », « 3 messages ». */
export const compte = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

export interface Priorite {
  href: string;
  titre: string;
  detail: string;
  /** page du site public plutôt qu'une page de l'Atelier */
  site?: boolean;
  /** lien d'aide vers une page officielle, affiché sous le titre */
  aide?: { href: string; label: string };
}

/**
 * Liste officielle des médiateurs de la consommation référencés par la CECMC (Commission
 * d'évaluation et de contrôle de la médiation de la consommation), publiée sur economie.gouv.fr.
 */
export const LISTE_MEDIATEURS = "https://www.economie.gouv.fr/mediation-conso/mediateurs-references";
/** Éco-organisme de la filière textile (inscription, déclaration annuelle, identifiant unique). */
export const SITE_REFASHION = "https://pro.refashion.fr";

/** Informations légales rappelées dans « À faire en priorité » tant qu'elles manquent (réponses de la créatrice du 12/11). */
export type RappelLegal = "siege" | "mediateur" | "idTextile";

/**
 * Lit le registre légal (content/legal/fields.ts) : un rappel n'existe que si son champ est vide,
 * et disparaît tout seul le jour où il est renseigné.
 */
export function rappelsLegaux(fields: Record<RappelLegal, { value: string }>): RappelLegal[] {
  return (["siege", "mediateur", "idTextile"] as const).filter((k) => !fields[k].value.trim());
}

export interface EtatDuJour {
  /** commandes en attente : paiement à vérifier ou annulées sans remboursement, la Maison contacte la cliente */
  blocked: number;
  /** commandes en retard sur le délai annoncé */
  late: number;
  rdvToday: number;
  /** messages à lire (nouveaux, brouillon prêt, confiés à la créatrice) */
  messages: number;
  received: number;
  ready: number;
  returns: number;
  proposals: number;
  reviews: number;
  /** pièces sans aucune taille vendable */
  unsellable: string[];
  /** pièces dont le prix ou le délai est encore provisoire */
  provisional: string[];
  /** informations légales encore vides dans le registre légal (rappelsLegaux) */
  legal?: RappelLegal[];
}

/**
 * Ce qui attend la créatrice, dans l'ordre où le faire : ce qui fait attendre une cliente d'abord
 * (retards, rendez-vous du jour, messages, commandes), puis la boutique (retours, propositions,
 * avis), ce qui manque au catalogue, enfin les informations légales que la Maison doit encore
 * choisir. Rien n'est inventé : chaque ligne vient d'un compte réel ou d'un champ vide du registre.
 * Aucune page de l'Atelier ne remplit le registre légal : les rappels légaux mènent à la page
 * du site où l'information s'affichera, et l'information se transmet à la personne qui s'occupe du
 * site (GUIDE-CREATRICE.md, partie 15).
 */
export function priorites(e: EtatDuJour): Priorite[] {
  const out: Priorite[] = [];
  if (e.blocked) out.push({ href: "/commandes", titre: e.blocked > 1 ? `${e.blocked} commandes en attente de votre appel` : "Une commande en attente de votre appel", detail: "Paiement à vérifier ou commande annulée : la cliente attend des nouvelles de la Maison." });
  if (e.late) out.push({ href: "/commandes", titre: `${compte(e.late, "commande", "commandes")} en retard sur le délai annoncé`, detail: "À faire avancer en priorité, ou à expliquer à la cliente." });
  if (e.rdvToday) out.push({ href: "/rendez-vous", titre: `${compte(e.rdvToday, "rendez-vous", "rendez-vous")} aujourd’hui`, detail: "Le lien de l’appel vidéo est dans Rendez-vous." });
  if (e.messages) out.push({ href: "/messages", titre: e.messages > 1 ? `${e.messages} clientes attendent une réponse` : "Une cliente attend une réponse", detail: "Une réponse est souvent déjà préparée : relisez-la, puis envoyez." });
  if (e.received) out.push({ href: "/commandes", titre: e.received > 1 ? `${e.received} commandes attendent d’être mises en confection` : "Une commande attend d’être mise en confection", detail: "Un geste la fait avancer, et la cliente reçoit l’e-mail de l’étape." });
  if (e.ready) out.push({ href: "/commandes", titre: e.ready > 1 ? `${e.ready} pièces prêtes à expédier` : "Une pièce prête à expédier", detail: "Ajoutez le numéro de suivi au moment de l’envoi." });
  if (e.returns) out.push({ href: "/retours", titre: `${compte(e.returns, "retour", "retours")} à traiter`, detail: "Demandes de retour et colis arrivés à l’atelier." });
  if (e.proposals) out.push({ href: "/validations", titre: `${compte(e.proposals, "proposition", "propositions")} à valider`, detail: "Rien ne part sans votre accord : prix, remboursements, lettres." });
  if (e.reviews) out.push({ href: "/avis", titre: `${compte(e.reviews, "avis", "avis")} à relire`, detail: "Un avis n’est publié qu’après votre lecture." });
  if (e.unsellable.length) out.push({ href: "/catalogue", titre: e.unsellable.length > 1 ? `${e.unsellable.length} pièces ne peuvent pas être achetées` : `« ${e.unsellable[0]} » ne peut pas être achetée`, detail: "Aucune taille n’est ouverte à la vente." });
  if (e.provisional.length) out.push({ href: "/catalogue", titre: e.provisional.length > 1 ? `${e.provisional.length} pièces ont un prix ou un délai à confirmer` : `Le prix ou le délai de « ${e.provisional[0]} » est à confirmer`, detail: "Une fois confirmé, la mention provisoire disparaît du site." });
  if (e.legal?.includes("siege")) out.push({ href: "/mentions-legales#editrice", site: true, titre: "Choisir l’adresse de la Maison", detail: "Choisissez une domiciliation, puis envoyez son adresse à la personne qui s’occupe du site." });
  if (e.legal?.includes("mediateur"))
    out.push({
      href: "/mentions-legales#mediation",
      site: true,
      titre: "Choisir un médiateur de la consommation",
      detail: "Obligatoire pour vendre en ligne. Choisissez-le dans la liste officielle, puis envoyez son nom à la personne qui s’occupe du site.",
      aide: { href: LISTE_MEDIATEURS, label: "Liste officielle des médiateurs" },
    });
  if (e.legal?.includes("idTextile"))
    out.push({
      href: "/mentions-legales#editrice",
      site: true,
      titre: "S’inscrire chez Refashion et Citeo",
      detail: "Obligatoire pour vendre des vêtements neufs en France et expédier des colis. Envoyez les deux identifiants reçus à la personne qui s’occupe du site.",
      aide: { href: SITE_REFASHION, label: "Site de Refashion pour les marques" },
    });
  return out;
}

export interface Evenement {
  date: string;
  texte: string;
  /** « atelier:/messages » pour une page de l'Atelier (convention du journal), « /boutique/… » pour le site */
  href?: string;
}

/**
 * Activité récente : messages reçus et gestes faits par les agents, les plus récents d'abord. Les
 * commandes ont leur propre liste (Dernières commandes), les gestes techniques (connexions, double
 * authentification) restent dans le journal.
 */
export function activiteRecente(sources: { messages: { date: string; name: string }[]; actions: { date: string; summary: string; status: string; agent?: string; target?: { href?: string } }[] }, n = 5): Evenement[] {
  const all: Evenement[] = [
    ...sources.messages.map((m) => ({ date: m.date, texte: m.name.trim() ? `Message ${de(prenom(m.name))}` : "Message d’une cliente", href: "atelier:/messages" })),
    // la Vue d'ensemble n'affiche pas les adresses des clientes (elles restent dans le journal)
    ...sources.actions.filter((a) => (a.status === "done" || a.status === "approved") && a.agent !== "systeme").map((a) => ({ date: a.date, texte: a.summary.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "une cliente"), href: a.target?.href })),
  ];
  return all.sort((a, b) => b.date.localeCompare(a.date)).slice(0, n);
}

/** « Camille Martin » → « Camille M. » : la Vue d'ensemble n'affiche pas les noms en entier. */
export function prenom(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0].toUpperCase()}.` : first || "Une cliente";
}

/**
 * Lien d'une action du journal : « atelier:/messages » (et l'ancien « /gestion/messages ») mène à
 * l'Atelier, sous son adresse ; le reste (« /boutique/… ») mène au site.
 */
export function lienAction(href: string, atelier: (path: string) => string): string {
  if (href.startsWith("atelier:")) return atelier(href.slice(8) || "/");
  if (href === "/gestion" || href.startsWith("/gestion/") || href.startsWith("/gestion#")) return atelier(href.slice(8) || "/");
  return href;
}
