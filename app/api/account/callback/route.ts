import { NextResponse } from "next/server";
import { exchangeAuthCode } from "@/lib/auth/customer";
import { ensureProfile } from "@/lib/customers";
import { cheminInterne } from "@/lib/security/redirect";

/** Retour de Google, d'Apple ou d'un lien de connexion reçu par e-mail. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = cheminInterne(url.searchParams.get("next"));
  const session = code ? await exchangeAuthCode(code) : null;
  if (!session) return NextResponse.redirect(new URL("/compte?connexion=echec", url));
  const terms = url.searchParams.get("cgu") ?? undefined;
  await ensureProfile(session, { termsVersion: terms });
  // sans CGU acceptées (première connexion par Google ou Apple), l'espace compte les demande d'abord
  return NextResponse.redirect(new URL(next, url));
}
