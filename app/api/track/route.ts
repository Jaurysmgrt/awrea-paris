import { NextResponse, type NextRequest } from "next/server";
import { compterMesure } from "@/lib/agents/analytics";
import { MesureSchema } from "@/lib/analytics/mesure";
import { ADMIN_COOKIE } from "@/lib/auth/admin";
import { getPublicProducts } from "@/lib/commerce";
import { DEFAULT_LOCALE, estRobot } from "@/lib/i18n/routing";
import { rateLimit } from "@/lib/security/rate-limit";

/**
 * Compteurs anonymes de la Maison, en totaux par jour : vue d'une fiche produit, ou étape du
 * parcours (visite et sa provenance, pièce ajoutée au panier, paiement commencé). Rien n'est déposé dans le
 * navigateur, et ni l'adresse IP ni l'appareil ne sont gardés. Ne comptent pas : les robots, et les
 * visites faites depuis un navigateur où l'Atelier est ouvert.
 */
export async function POST(req: NextRequest) {
  const limited = await rateLimit(req, "mesure", { limit: 120, windowSeconds: 600 });
  if (limited) return limited;
  const parsed = MesureSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  if (estRobot(req.headers.get("user-agent")) || req.cookies.has(ADMIN_COOKIE)) return NextResponse.json({ ok: true });
  const mesure = parsed.data;
  // une pièce du catalogue public seulement : aucun autre nom n'entre dans les compteurs
  if ("handle" in mesure && mesure.handle && !(await getPublicProducts(DEFAULT_LOCALE)).some((p) => p.handle === mesure.handle)) return NextResponse.json({ ok: true });
  await compterMesure(mesure);
  return NextResponse.json({ ok: true });
}
