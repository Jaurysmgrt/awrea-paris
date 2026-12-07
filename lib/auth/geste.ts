/**
 * Le geste qui ouvre l'Atelier, nommé comme l'appareil le nomme (demande de la créatrice du 06/12 :
 * « l'empreinte » sur ses téléphones Android, Face ID sur son iPhone). Sur un iPad, un Mac ou un
 * ordinateur, on ne sait pas lequel des deux l'appareil propose : les deux sont nommés. La clé
 * d'accès est la même partout (lib/auth/passkeys.ts), et le système affiche de toute façon sa
 * propre fenêtre ; ce nom ne sert qu'aux boutons et aux messages de l'Atelier.
 */
export type Geste = "Face ID" | "votre empreinte" | "Face ID ou l’empreinte";

export const GESTE_INCONNU: Geste = "Face ID ou l’empreinte";

export function gesteDeLAppareil(userAgent: string): Geste {
  if (/Android/i.test(userAgent)) return "votre empreinte";
  if (/iPhone|iPod/.test(userAgent)) return "Face ID";
  return GESTE_INCONNU;
}
