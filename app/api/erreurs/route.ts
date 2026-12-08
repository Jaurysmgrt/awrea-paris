import { NextResponse } from "next/server";
import { z } from "zod";
import { reportError } from "@/lib/errors/report";
import { rateLimit } from "@/lib/security/rate-limit";

const Body = z.object({ message: z.string().max(500), stack: z.string().max(2000).optional(), path: z.string().max(300).optional() });

function depuisLeSite(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    const host = new URL(origin).host;
    return host === new URL(req.url).host || host === req.headers.get("x-forwarded-host");
  } catch {
    return false;
  }
}

/** Erreurs du navigateur (components/analytics/ErrorReporter.tsx), limitées pour ne rien inonder. */
export async function POST(req: Request) {
  // un navigateur annonce toujours l'origine d'un envoi : sans elle, ce n'est pas une page du site
  if (!depuisLeSite(req)) return new NextResponse(null, { status: 204 });
  const limited = await rateLimit(req, "erreurs", { limit: 10, windowSeconds: 600 });
  if (limited) return limited;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 204 });
  await reportError({ source: "navigateur", ...parsed.data });
  return new NextResponse(null, { status: 204 });
}
