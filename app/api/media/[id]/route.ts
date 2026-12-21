import { kv } from "@/lib/store";
import type { StoredMedia } from "@/lib/agents/team/catalogue";

/**
 * Sert les photos déposées par l'atelier (fiches des pièces, avis). `?l=960` : la copie légère de
 * 960 px de large, préparée au dépôt depuis le 21/12 ; la photo entière pour une photo plus ancienne.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{6,40}$/.test(id)) return new Response("Introuvable", { status: 404 });
  const legere = new URL(req.url).searchParams.get("l") === "960";
  const m = (legere ? await kv.get<StoredMedia>(`media:${id}:960`) : null) ?? (await kv.get<StoredMedia>(`media:${id}`));
  if (!m) return new Response("Introuvable", { status: 404 });
  return new Response(Buffer.from(m.data, "base64"), {
    headers: { "Content-Type": m.mediaType, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
