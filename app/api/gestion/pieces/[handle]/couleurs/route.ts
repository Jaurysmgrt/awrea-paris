/** Atelier › Produits : les couleurs d'une pièce et les photos de chacune (20/12). */
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/lib/auth/admin";
import { logAction } from "@/lib/agents/log";
import { CatalogueError, changerCouleurs } from "@/lib/commerce/atelier-catalogue";
import { COULEURS_MAX, TEINTES } from "@/lib/commerce/couleurs";
import { PHOTOS_MAX } from "@/lib/commerce/statut-pieces";

export const dynamic = "force-dynamic";

const Handle = z.string().regex(/^[a-z0-9][a-z0-9-]{0,119}$/);
// adresse d'une photo : vérifiée ensuite contre les photos de la pièce elle-même
const Photo = z.string().min(1).max(500);
const Body = z
  .object({
    couleurs: z.array(z.object({ teinte: z.enum(TEINTES), photos: z.array(Photo).max(PHOTOS_MAX) }).strict()).max(COULEURS_MAX),
  })
  .strict();

export async function POST(req: Request, { params }: { params: Promise<{ handle: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const handle = Handle.safeParse((await params).handle);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!handle.success || !parsed.success) return NextResponse.json({ error: "Demande illisible." }, { status: 400 });
  try {
    const r = await changerCouleurs(handle.data, parsed.data.couleurs);
    await logAction({ agent: "systeme", kind: "couleurs_piece", status: "done", summary: `Par l’atelier · ${r.summary}`, target: { type: "product", id: handle.data, label: r.title, href: `atelier:/catalogue/${handle.data}` } });
    return NextResponse.json({ ok: true, message: r.summary });
  } catch (e) {
    if (e instanceof CatalogueError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[gestion/pieces/couleurs]", e);
    return NextResponse.json({ error: "Les couleurs n’ont pas pu être enregistrées. Merci de réessayer." }, { status: 502 });
  }
}
