/**
 * Codes promo : leur stockage, le contrôle au panier et la prise d'un code par une commande (règles :
 * lib/promo/regles.ts). La liste tient dans une seule clé, écrite sous verrou ; les utilisations se
 * lisent dans les commandes. Créés, changés et arrêtés par une personne connectée à l'Atelier
 * seulement (app/api/gestion/promotions) : aucun agent ne peut en créer.
 */
import "server-only";
import { kv } from "@/lib/store";
import { avecVerrou } from "@/lib/store/verrou";
import { parisDay } from "@/lib/appointments";
import { getOrders } from "@/lib/commerce/orders";
import type { Order } from "@/lib/commerce/types";
import { CODES_MAX, commandesAvec, decisionCode, normaliserCode, refusCode, remiseDuCode, type CodePromo, type RefusCode } from "./regles";

export * from "./regles";

const CLE = "promo:codes";

export const listerCodes = async (): Promise<CodePromo[]> => (await kv.get<CodePromo[]>(CLE)) ?? [];

export async function lireCode(brut: string): Promise<CodePromo | undefined> {
  const code = normaliserCode(brut);
  return code ? (await listerCodes()).find((c) => c.code === code) : undefined;
}

export type EchecCode = "existe" | "absent" | "trop" | "servi";

/** Crée un code (nom libre) ou change un code existant ; son nom et sa date de création ne changent jamais. */
export async function enregistrerCode(c: Omit<CodePromo, "creeLe">, mode: "creer" | "modifier"): Promise<{ ok: true; code: CodePromo } | { ok: false; raison: EchecCode }> {
  return avecVerrou(CLE, async () => {
    const liste = await listerCodes();
    const avant = liste.find((x) => x.code === c.code);
    if (mode === "creer" && avant) return { ok: false, raison: "existe" } as const;
    if (mode === "modifier" && !avant) return { ok: false, raison: "absent" } as const;
    if (!avant && liste.length >= CODES_MAX) return { ok: false, raison: "trop" } as const;
    const code: CodePromo = { ...c, creeLe: avant?.creeLe ?? new Date().toISOString(), ...(avant?.arrete ? { arrete: true } : {}) };
    await kv.set(CLE, avant ? liste.map((x) => (x.code === c.code ? code : x)) : [code, ...liste]);
    return { ok: true, code } as const;
  });
}

/** Arrête un code, ou le remet en route. */
export async function arreterCode(nom: string, arrete: boolean): Promise<CodePromo | null> {
  return avecVerrou(CLE, async () => {
    const liste = await listerCodes();
    const c = liste.find((x) => x.code === nom);
    if (!c) return null;
    const { arrete: _a, ...reste } = c;
    void _a;
    const maj: CodePromo = arrete ? { ...reste, arrete: true } : reste;
    await kv.set(CLE, liste.map((x) => (x.code === nom ? maj : x)));
    return maj;
  });
}

/** Supprime un code jamais utilisé ; un code qui a servi reste, avec ses commandes (il s'arrête). */
export async function supprimerCode(nom: string): Promise<{ ok: true } | { ok: false; raison: EchecCode }> {
  return avecVerrou(CLE, async () => {
    const liste = await listerCodes();
    if (!liste.some((x) => x.code === nom)) return { ok: false, raison: "absent" } as const;
    if ((await getOrders()).some((o) => o.discount?.code === nom && !o.privilege)) return { ok: false, raison: "servi" } as const;
    await kv.set(CLE, liste.filter((x) => x.code !== nom));
    return { ok: true } as const;
  });
}

const utilisationsDe = async (c: CodePromo | undefined, maintenant: Date) => (c?.limite ? commandesAvec(await getOrders(), c.code, maintenant).length : 0);

/**
 * Le code au panier : la remise, ou pourquoi il ne s'applique pas. Seules les commandes payées comptent
 * ici ; les paiements en cours et l'adresse de la cliente se jugent à la commande (`prendreCode`).
 */
export async function codeAuPanier(brut: string, sousTotal: number, maintenant = new Date()): Promise<{ code: CodePromo; montant: number } | { code?: CodePromo; refus: RefusCode }> {
  const code = await lireCode(brut);
  const refus = refusCode(code, { jour: parisDay(maintenant).day, sousTotal, utilisations: await utilisationsDe(code, maintenant) });
  if (refus) return { ...(code ? { code } : {}), refus };
  return { code: code!, montant: remiseDuCode(code!, sousTotal) };
}

/**
 * Prend le code pour une commande et l'enregistre (`enregistrer`) sous le verrou du code : le nombre
 * d'utilisations et « une fois par cliente » se jugent sur les commandes déjà enregistrées, jamais deux
 * à la fois. `fermer` ferme chez Stripe une page de paiement encore ouverte de la même cliente. Une fois
 * la page de paiement ouverte, la cliente règle le prix annoncé, même si le code s'arrête entre-temps
 * (quarante-cinq minutes au plus).
 */
export async function prendreCode(nom: string, email: string, fermer: (o: Order) => Promise<boolean>, enregistrer: () => Promise<void>, maintenant = new Date()): Promise<{ ok: true } | { ok: false; raison: RefusCode }> {
  return avecVerrou(`promo:${nom}`, async () => {
    const code = await lireCode(nom);
    if (!code || refusCode({ ...code, minimum: undefined, limite: undefined }, { jour: parisDay(maintenant).day, sousTotal: 0, utilisations: 0 })) return { ok: false, raison: "fini" } as const;
    const d = decisionCode(code, await getOrders(), email, maintenant);
    if (!d.ok) return d;
    for (const o of d.aFermer) {
      const ferme = await Promise.race([fermer(o).catch(() => false), new Promise<boolean>((r) => setTimeout(() => r(false), 8000))]);
      if (!ferme) return { ok: false, raison: "occupe" } as const;
    }
    await enregistrer();
    return { ok: true } as const;
  });
}
