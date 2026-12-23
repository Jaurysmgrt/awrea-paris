import { NextResponse } from "next/server";
import { accorderIndice, getCustomerSession } from "@/lib/auth/customer";
import { getProfile } from "@/lib/customers";
import { compteAMontrer } from "@/lib/customers/compte-montre";

export const dynamic = "force-dynamic";

/** Le prénom de la cliente connectée, pour l'en-tête du site (`null` si la session a pris fin). */
export async function GET() {
  const session = await getCustomerSession();
  await accorderIndice(Boolean(session));
  return NextResponse.json({ compte: session ? compteAMontrer(await getProfile(session).catch(() => null)) : null });
}
