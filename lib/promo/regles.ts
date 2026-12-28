/**
 * Codes promo de la Maison (demande du 28/12 : « un générateur de codes promo, et voir lesquels sont
 * actifs avec la réduction ») : règles pures, sans stockage ni réseau, partagées par le panier, la
 * commande, l'Atelier et les tests.
 *
 * - une réduction en pourcentage ou en euros, sur les pièces du panier (jamais sur la livraison ni
 *   l'emballage) ;
 * - des dates facultatives (jours de Paris, compris), un achat minimum, un nombre de commandes au plus,
 *   une seule fois par adresse e-mail ou non ;
 * - un seul code par commande, jamais avec le privilège de bienvenue (lib/privilege) ;
 * - les utilisations ne se comptent pas à part : elles se lisent dans les commandes, qui gardent le
 *   code et le montant retiré. Un code changé ou arrêté ne change donc jamais une commande passée.
 */
import { cleCanonique } from "@/lib/crm/regles";
import { CODE_PRIVILEGE, commandeEncorePayable } from "@/lib/privilege/regles";
import { formatPrice } from "@/lib/format";
import type { Order } from "@/lib/commerce/types";

export type TypeRemise = "pourcentage" | "montant";

export interface CodePromo {
  code: string;
  type: TypeRemise;
  /** pour cent (1 à 90), ou centimes */
  valeur: number;
  /** premier et dernier jour, AAAA-MM-JJ, heure de Paris, compris */
  debut?: string;
  fin?: string;
  /** achat minimum en pièces, centimes */
  minimum?: number;
  /** nombre de commandes au plus, toutes clientes confondues */
  limite?: number;
  /** une seule commande par adresse e-mail */
  uneFois: boolean;
  /** arrêté à la main dans l'Atelier */
  arrete?: boolean;
  /** pour la créatrice seulement, jamais montré aux clientes */
  note?: string;
  creeLe: string;
}

/** Au-delà, une faute de frappe (« 100 » pour « 10 ») donnerait la pièce ; Stripe refuse aussi une commande à 0 €. */
export const POURCENTAGE_MAX = 90;
/** ce qui reste toujours à régler avec un code en euros (centimes) */
export const RESTE_MINIMUM = 100;
export const CODES_MAX = 200;
export const FORMAT_CODE = /^[A-Z0-9]{4,20}$/;

/** « noël 10 » → « NOEL10 » : ce que la créatrice ou la cliente tape, tel que le code est gardé. */
export const normaliserCode = (brut: string): string =>
  brut
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/[\s'’._-]+/g, "");

/** sans O, 0, I, 1, L ni les lettres qui se confondent : le code se dicte et se recopie sans erreur */
const LETTRES = "ACDEFGHJKMNPQRTUVWXY";
const CHIFFRES = "34679";

/** Un code au hasard, « AWREA » puis cinq signes. `hasard(n)` rend un entier entre 0 et n − 1. */
export function proposerCode(hasard: (n: number) => number, pris: ReadonlySet<string> = new Set()): string {
  for (let essai = 0; essai < 50; essai++) {
    const signes = [LETTRES, CHIFFRES, LETTRES, CHIFFRES, LETTRES].map((s) => s[hasard(s.length)]);
    const code = `AWREA${signes.join("")}`;
    if (!pris.has(code)) return code;
  }
  throw new Error("Aucun code libre.");
}

/** Centimes retirés pour des pièces à ce prix (l'achat minimum se juge à part, `refusCode`). */
export function remiseDuCode(c: Pick<CodePromo, "type" | "valeur">, sousTotal: number): number {
  if (sousTotal <= 0) return 0;
  if (c.type === "pourcentage") return Math.round((sousTotal * c.valeur) / 100);
  return Math.max(0, Math.min(c.valeur, sousTotal - RESTE_MINIMUM));
}

export type EtatCode = "actif" | "a-venir" | "termine" | "epuise" | "arrete";

/** État d'un code au jour `jour` (Paris), après `utilisations` commandes payées. */
export function etatCode(c: CodePromo, jour: string, utilisations: number): EtatCode {
  if (c.arrete) return "arrete";
  if (c.fin && jour > c.fin) return "termine";
  if (c.limite && utilisations >= c.limite) return "epuise";
  if (c.debut && jour < c.debut) return "a-venir";
  return "actif";
}

export type RefusCode = "inconnu" | "fini" | "minimum" | "dejaServi" | "occupe";

/**
 * Le code s'applique-t-il à ce panier ? Un code pas encore ouvert répond comme un code inconnu : une
 * promotion à venir ne se devine pas.
 */
export function refusCode(c: CodePromo | undefined, v: { jour: string; sousTotal: number; utilisations: number }): RefusCode | null {
  if (!c) return "inconnu";
  const etat = etatCode(c, v.jour, v.utilisations);
  if (etat === "a-venir") return "inconnu";
  if (etat !== "actif") return "fini";
  if (c.minimum && v.sousTotal < c.minimum) return "minimum";
  return null;
}

type CommandeAvecCode = Pick<Order, "id" | "email" | "status" | "discount" | "privilege" | "payment" | "lines" | "total">;

const porte = (o: CommandeAvecCode, code: string) => !o.privilege && o.discount?.code === code && code !== CODE_PRIVILEGE;

/** Commandes payées avec ce code (une commande remboursée ensuite compte : le code a servi). */
export const commandesAvec = <T extends CommandeAvecCode>(commandes: readonly T[], code: string, maintenant: Date): T[] => commandes.filter((o) => porte(o, code) && commandeEncorePayable(o, maintenant) === "payee");

export interface BilanCode {
  commandes: number;
  /** centimes encaissés, livraison comprise, hors commandes remboursées ou bloquées */
  ventes: number;
  /** centimes accordés */
  remises: number;
}

export function bilanCode(commandes: readonly CommandeAvecCode[], code: string, maintenant: Date): BilanCode {
  const faites = commandesAvec(commandes, code, maintenant);
  const gardees = faites.filter((o) => o.status !== "refunded" && o.status !== "blocked");
  return { commandes: faites.length, ventes: gardees.reduce((t, o) => t + o.total, 0), remises: gardees.reduce((t, o) => t + (o.discount?.amount ?? 0), 0) };
}

/**
 * Au moment de payer : la commande peut-elle prendre ce code ? Les commandes des autres clientes dont
 * la page de paiement est ouverte comptent (deux clientes ne prennent jamais la dernière utilisation).
 * Les pages de paiement encore ouvertes de la même adresse sont à fermer d'abord quand elles
 * prendraient une utilisation de trop (`aFermer`) : une cliente qui recommence n'est pas bloquée par
 * son propre essai.
 */
export function decisionCode<T extends CommandeAvecCode>(c: CodePromo, commandes: readonly T[], email: string, maintenant: Date): { ok: true; aFermer: T[] } | { ok: false; raison: "fini" | "dejaServi" | "occupe" } {
  const cle = cleCanonique(email);
  const tenues = commandes.filter((o) => porte(o, c.code)).map((o) => ({ o, etat: commandeEncorePayable(o, maintenant), sienne: cleCanonique(o.email) === cle })).filter((x) => x.etat !== "libre");
  const reprises = tenues.filter((x) => x.sienne && x.etat === "payable").map((x) => x.o);
  if (c.uneFois && tenues.some((x) => x.sienne && x.etat !== "payable")) return { ok: false, raison: "dejaServi" };
  if (c.limite) {
    if (tenues.filter((x) => x.etat === "payee").length >= c.limite) return { ok: false, raison: "fini" };
    if (tenues.length - reprises.length >= c.limite) return { ok: false, raison: "occupe" };
  }
  return { ok: true, aFermer: c.uneFois || (c.limite && tenues.length >= c.limite) ? reprises : [] };
}

// ------------------------------------------------------------------ mots de l'Atelier

/** « 10 % » ou « 20 € » */
export const reductionEnMots = (c: Pick<CodePromo, "type" | "valeur">): string => (c.type === "pourcentage" ? `${c.valeur}\u00a0%` : formatPrice(c.valeur));

const jourEnMots = (jour: string, avecAnnee: boolean) => {
  const texte = new Date(`${jour}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...(avecAnnee ? { year: "numeric" } : {}), timeZone: "UTC" });
  return texte.replace(/^1 /, "1er ");
};

/** « du 2 au 31 janvier », « jusqu’au 31 janvier », « à partir du 2 janvier », « sans date de fin » */
export function datesEnMots(c: Pick<CodePromo, "debut" | "fin">, aujourdhui: string): string {
  const annee = (j: string) => j.slice(0, 4) !== aujourdhui.slice(0, 4);
  const commence = c.debut && c.debut > aujourdhui ? c.debut : undefined;
  if (commence && c.fin) return commence === c.fin ? `le ${jourEnMots(c.fin, annee(c.fin))} seulement` : `du ${jourEnMots(commence, annee(commence) && commence.slice(0, 4) !== c.fin.slice(0, 4))} au ${jourEnMots(c.fin, annee(c.fin))}`;
  if (c.fin) return c.fin === aujourdhui ? "jusqu’à ce soir" : `jusqu’au ${jourEnMots(c.fin, annee(c.fin))}`;
  if (commence) return `à partir du ${jourEnMots(commence, annee(commence))}`;
  return "sans date de fin";
}

/** Les conditions d'un code en une ligne : « jusqu’au 31 janvier, dès 100 € d’achat, une fois par cliente ». */
export function conditionsEnMots(c: CodePromo, aujourdhui: string): string {
  const termine = c.fin && c.fin < aujourdhui;
  return [
    termine ? `terminé le ${jourEnMots(c.fin!, c.fin!.slice(0, 4) !== aujourdhui.slice(0, 4))}` : datesEnMots(c, aujourdhui),
    c.minimum ? `dès ${formatPrice(c.minimum)} d’achat` : "",
    c.limite ? (c.limite === 1 ? "une seule commande en tout" : `${c.limite} commandes au plus`) : "",
    // une limite d'une commande dit déjà « une fois »
    c.uneFois && c.limite !== 1 ? "une fois par cliente" : "",
  ]
    .filter(Boolean)
    .join(", ");
}

const ORDRE: Record<EtatCode, number> = { actif: 0, "a-venir": 1, epuise: 2, termine: 2, arrete: 2 };

/** Les codes actifs d'abord, puis à venir, puis les autres ; du plus récent au plus ancien dans chaque groupe. */
export const trierCodes = <T extends { etat: EtatCode; creeLe: string }>(codes: readonly T[]): T[] => [...codes].sort((a, b) => ORDRE[a.etat] - ORDRE[b.etat] || b.creeLe.localeCompare(a.creeLe));
