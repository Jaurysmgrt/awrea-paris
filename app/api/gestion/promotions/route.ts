import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/lib/auth/admin";
import { logAction } from "@/lib/agents/log";
import { parisDay } from "@/lib/appointments";
import { arreterCode, conditionsEnMots, enregistrerCode, FORMAT_CODE, normaliserCode, POURCENTAGE_MAX, reductionEnMots, supprimerCode, type EchecCode } from "@/lib/promo";

/**
 * Atelier : créer, changer, arrêter ou supprimer un code promo. Session de l'Atelier et double
 * authentification exigées (isAdmin), contrôle d'origine par proxy.ts, validation Zod, chaque geste
 * inscrit au journal. Réservé à une personne connectée : aucun agent ne passe par ici.
 */
const Jour = z.iso.date().optional();
const Code = z.string().max(60).transform(normaliserCode).pipe(z.string().regex(FORMAT_CODE, "Le code doit avoir de 4 à 20 lettres ou chiffres."));

const Fiche = z
  .object({
    code: Code,
    type: z.enum(["pourcentage", "montant"]),
    valeur: z.number("Indiquez la réduction.").int("La réduction doit être un nombre entier.").min(1, "Indiquez la réduction."),
    debut: Jour,
    fin: Jour,
    minimum: z.number().int().min(100).max(1_000_000).optional(),
    limite: z.number().int().min(1).max(100_000).optional(),
    uneFois: z.boolean(),
    note: z.string().trim().max(120).optional(),
  })
  .refine((c) => c.type !== "pourcentage" || c.valeur <= POURCENTAGE_MAX, `Une réduction ne dépasse pas ${POURCENTAGE_MAX}\u00a0%.`)
  .refine((c) => c.type !== "montant" || (c.valeur >= 100 && c.valeur <= 100_000), "La réduction doit être entre 1\u00a0€ et 1\u00a0000\u00a0€.")
  .refine((c) => !c.debut || !c.fin || c.debut <= c.fin, "Le dernier jour doit venir après le premier.")
  .refine((c) => c.code !== "PRIVILEGE", "Ce nom est réservé au privilège de bienvenue. Choisissez-en un autre.");

const Geste = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creer"), fiche: Fiche }),
  z.object({ action: z.literal("modifier"), fiche: Fiche }),
  z.object({ action: z.literal("arreter"), code: Code }),
  z.object({ action: z.literal("reprendre"), code: Code }),
  z.object({ action: z.literal("supprimer"), code: Code }),
]);

const ECHECS: Record<EchecCode, string> = {
  existe: "Ce code existe déjà. Choisissez-en un autre, ou modifiez celui qui existe.",
  absent: "Ce code n’existe plus. Rechargez la page.",
  trop: "Vous avez déjà 200 codes. Supprimez-en un qui n’a jamais servi.",
  servi: "Ce code a déjà servi : il reste avec ses commandes. Vous pouvez l’arrêter.",
};

const refus = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  if (!(await isAdmin())) return refus("Non autorisé", 401);
  const lu = Geste.safeParse(await req.json().catch(() => null));
  if (!lu.success) {
    // seules les phrases écrites ici s'affichent ; un message technique de Zod devient une phrase simple
    const phrase = lu.error.issues.map((i) => i.message).find((m) => /^[A-ZÀ-Ý].*\.$/.test(m) && !/^(Invalid|Too|Expected|Unrecognized)/.test(m));
    return refus(phrase ?? "Vérifiez les champs du code.");
  }
  const g = lu.data;
  const noter = (code: string, summary: string) =>
    logAction({ agent: "systeme", kind: "promotion", status: "done", summary, target: { type: "promotion", id: code, label: code, href: "atelier:/promotions" } }).catch(() => null);

  if (g.action === "creer" || g.action === "modifier") {
    const r = await enregistrerCode(g.fiche, g.action);
    if (!r.ok) return refus(ECHECS[r.raison], 409);
    await noter(r.code.code, `Code promo ${r.code.code} ${g.action === "creer" ? "créé" : "modifié"} : ${reductionEnMots(r.code)}, ${conditionsEnMots(r.code, parisDay(new Date()).day)}`);
    return NextResponse.json({ ok: true, code: r.code.code });
  }
  if (g.action === "supprimer") {
    const r = await supprimerCode(g.code);
    if (!r.ok) return refus(ECHECS[r.raison], 409);
    await noter(g.code, `Code promo ${g.code} supprimé`);
    return NextResponse.json({ ok: true, message: `Le code ${g.code} est supprimé.` });
  }
  const c = await arreterCode(g.code, g.action === "arreter");
  if (!c) return refus(ECHECS.absent, 409);
  await noter(c.code, `Code promo ${c.code} ${g.action === "arreter" ? "arrêté" : "remis en route"}`);
  return NextResponse.json({ ok: true, message: g.action === "arreter" ? "Arrêté : il ne fonctionne plus." : "Remis en route." });
}
