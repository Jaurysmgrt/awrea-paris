/**
 * Qui fait la demande : adresse IP du visiteur (limitation de débit, blocage après plusieurs échecs)
 * et empreinte d'une adresse e-mail. Sans dépendance à Next, pour les tests unitaires.
 */
export function clientIp(req: Request): string {
  const h = req.headers;
  // sur Vercel, l'adresse vient des en-têtes que Vercel pose lui-même (une valeur envoyée par le
  // visiteur est écrasée) ; ailleurs (local, tests), le premier relais annoncé
  if (process.env.VERCEL) return h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "inconnue";
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

/** Empreinte courte d'une adresse e-mail, pour compter les essais sans garder l'adresse en clair. */
export async function empreinte(valeur: string): Promise<string> {
  const data = new TextEncoder().encode(valeur.trim().toLowerCase());
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Array.from(hash.slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}
