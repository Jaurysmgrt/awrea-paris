/** Atelier › Produits : supprimer une pièce en brouillon (20/12). */
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/lib/auth/admin";
import { logAction } from "@/lib/agents/log";
import { CatalogueError, supprimerBrouillon } from "@/lib/commerce/atelier-catalogue";

export const dynamic = "force-dynamic";

const Handle = z.string().regex(/^[a-z0-9][a-z0-9-]{0,119}$/);
const Body = z.object({}).strict();

export async function POST(req: Request, { params }: { params: Promise<{ handle: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const handle = Handle.safeParse((await params).handle);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!handle.success || !parsed.success) return NextResponse.json({ error: "Demande illisible." }, { status: 400 });
  try {
    const r = await supprimerBrouillon(handle.data);
    await logAction({ agent: "systeme", kind: "suppression_piece", status: "done", summary: `Par l’atelier · ${r.summary}`, target: { type: "product", id: handle.data, label: r.title } });
    return NextResponse.json({ ok: true, message: r.summary });
  } catch (e) {
    if (e instanceof CatalogueError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[gestion/pieces/supprimer]", e);
    return NextResponse.json({ error: "Le brouillon n’a pas pu être supprimé. Merci de réessayer." }, { status: 502 });
  }
}
