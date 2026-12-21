/**
 * Atelier › Produits › une pièce : nom, accroche, description, référencement, et depuis le 19/12
 * les autres rubriques de la fiche (détails, composition, doublure, entretien, coupe, taille portée
 * par la mannequin).
 * Réservé aux comptes de l'Atelier (session revérifiée ici) ; origine contrôlée par proxy.ts ;
 * entrées validées (Zod) ; chaque changement est noté au journal.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/lib/auth/admin";
import { logAction } from "@/lib/agents/log";
import { CatalogueError, modifierTextes } from "@/lib/commerce/atelier-catalogue";
import { lignes, paragraphes } from "@/lib/commerce/statut-pieces";

export const dynamic = "force-dynamic";

const Handle = z.string().regex(/^[a-z0-9][a-z0-9-]{0,119}$/);
const Body = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    tagline: z.string().trim().max(200).optional(),
    description: z.string().max(6000).optional(),
    seoTitle: z.string().trim().min(2).max(120).optional(),
    seoDescription: z.string().trim().max(320).optional(),
    // une entrée par ligne
    details: z.string().max(3000).optional(),
    materials: z
      .array(
        z
          .object({
            name: z.string().trim().min(1).max(60),
            // plus de pourcentage de la matière depuis le 21/12 ; admis s'il arrive encore, puis oublié
            percent: z.number().int().min(1).max(100).optional(),
            // le détail d'une matière (20/12) : 50 % polyester, 50 % élasthanne pour une maille
            fibres: z
              .array(z.object({ name: z.string().trim().min(1).max(60), percent: z.number().int().min(1).max(100) }).strict())
              .max(6)
              .optional(),
          })
          .strict(),
      )
      .max(8)
      .optional(),
    lining: z.string().trim().max(200).optional(),
    // une entrée par ligne
    care: z.string().max(3000).optional(),
    fit: z.string().trim().max(600).optional(),
    model: z.string().trim().max(200).optional(),
  })
  .strict();

export async function PATCH(req: Request, { params }: { params: Promise<{ handle: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const handle = Handle.safeParse((await params).handle);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!handle.success || !parsed.success) return NextResponse.json({ error: "Ces textes n’ont pas pu être lus. Vérifiez le nom (2 caractères au moins), la longueur des textes et les pourcentages de la composition (nombres entiers de 1 à 100)." }, { status: 400 });
  const b = parsed.data;
  try {
    const r = await modifierTextes(handle.data, {
      title: b.title,
      tagline: b.tagline,
      description: b.description !== undefined ? paragraphes(b.description) : undefined,
      seo: b.seoTitle !== undefined && b.seoDescription !== undefined ? { title: b.seoTitle, description: b.seoDescription } : undefined,
      details: b.details !== undefined ? lignes(b.details) : undefined,
      materials: b.materials,
      lining: b.lining,
      care: b.care !== undefined ? lignes(b.care) : undefined,
      fit: b.fit,
      model: b.model,
    });
    await logAction({ agent: "systeme", kind: "update_piece", status: "done", summary: `Par l’atelier · ${r.summary}`, target: { type: "product", id: handle.data, label: r.title, href: `atelier:/catalogue/${handle.data}` } });
    return NextResponse.json({ ok: true, summary: r.summary });
  } catch (e) {
    if (e instanceof CatalogueError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[gestion/pieces]", e);
    return NextResponse.json({ error: "Les textes n’ont pas pu être enregistrés. Merci de réessayer." }, { status: 502 });
  }
}
