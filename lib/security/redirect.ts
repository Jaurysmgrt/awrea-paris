/**
 * Adresse de retour après une connexion (`?next=`) : toujours une page du site, jamais une autre
 * adresse. `//exemple.com`, `/\exemple.com` ou une adresse encodée qui sortirait du site sont
 * refusés (redirection ouverte), et l'on garde seulement le chemin, la requête et le fragment.
 */
const BASE = "https://awrea.invalid";

export function cheminInterne(next: string | null | undefined, repli = "/compte"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return repli;
  if (/[\u0000-\u001f\\]/.test(next)) return repli;
  try {
    const u = new URL(next, BASE);
    if (u.origin !== BASE) return repli;
    const chemin = `${u.pathname}${u.search}${u.hash}`;
    return chemin.startsWith("//") ? repli : chemin;
  } catch {
    return repli;
  }
}
