import { NextResponse } from "next/server";
import { recordStep, recordView } from "@/lib/agents/analytics";
import { MesureSchema } from "@/lib/analytics/mesure";
import { rateLimit } from "@/lib/security/rate-limit";

/**
 * Mesure de la Maison, agrégée par semaine, sans cookie ni donnée personnelle (envoyée seulement
 * avec l'accord de mesure d'audience) : vue d'une fiche produit, ou étape du parcours (visite,
 * ajout au panier, paiement commencé).
 */
export async function POST(req: Request) {
  const limited = await rateLimit(req, "mesure", { limit: 120, windowSeconds: 600 });
  if (limited) return limited;
  const parsed = MesureSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  if ("handle" in parsed.data) await recordView(parsed.data.handle);
  else await recordStep(parsed.data.etape);
  return NextResponse.json({ ok: true });
}
