import { NextResponse } from "next/server";
import { z } from "zod";
import { kv } from "@/lib/store";
import { isAdmin } from "@/lib/auth/admin";
import type { StoredMedia } from "@/lib/agents/team/catalogue";
import { LARGEUR_LEGERE, preparerPhotoPiece } from "@/lib/commerce/photos-pieces";

/**
 * Dépôt d'une photo de pièce. Le navigateur envoie la photo d'origine quand elle est assez légère,
 * sinon une copie très peu compressée ; le serveur la prépare (`preparerPhotoPiece` : portrait 2:3,
 * grande taille nette, copie légère de 960 px) et garde les deux.
 */
const Body = z.object({
  name: z.string().max(120),
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  data: z.string().max(3_800_000),
  width: z.number().int().positive().max(8000),
  height: z.number().int().positive().max(8000),
});

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Image invalide ou trop lourde." }, { status: 400 });
  const prete = await preparerPhotoPiece(Buffer.from(parsed.data.data, "base64")).catch(() => null);
  if (!prete) return NextResponse.json({ error: "Cette photo n’a pas pu être lue. Essayez-en une autre." }, { status: 400 });
  // identifiant imprévisible (32 caractères) : /api/media/<id> est public, et les photos d'une pièce
  // pas encore dévoilée ne doivent pas se deviner
  const id = crypto.randomUUID().replaceAll("-", "");
  const { photo, legere } = prete;
  const media: StoredMedia = { id, name: parsed.data.name, mediaType: "image/webp", data: photo.data.toString("base64"), width: photo.width, height: photo.height };
  await kv.set(`media:${id}`, media);
  if (legere) await kv.set(`media:${id}:${LARGEUR_LEGERE}`, { ...media, data: legere.data.toString("base64"), width: legere.width, height: legere.height } satisfies StoredMedia);
  return NextResponse.json({ id, url: `/api/media/${id}`, width: photo.width, height: photo.height });
}
