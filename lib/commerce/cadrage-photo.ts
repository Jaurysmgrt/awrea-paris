/**
 * Cadrage automatique des photos déposées dans l'Atelier (demande du 21/12 : « je veux mettre la
 * photo et ça la met à la bonne dimension, dans une bonne qualité »). Toutes les photos des pièces
 * sont montrées en portrait 2:3. Une photo sur un fond uni (un packshot sur fond blanc, par exemple)
 * est prolongée de ce même fond jusqu'au portrait 2:3 : la pièce reste entière, rien n'est coupé, et
 * la photo a exactement la taille des autres. Une photo sans fond uni est gardée telle quelle ; le
 * site la recadre au centre, comme aujourd'hui.
 *
 * Fonctions pures (sans bibliothèque d'image) : `lib/commerce/photos-pieces.ts` s'en sert avec sharp,
 * les tests unitaires les vérifient seules.
 */

/** Rapport largeur / hauteur des photos des pièces (portrait 2:3, `.media--portrait`). */
export const RATIO_PORTRAIT = 2 / 3;

export interface Couleur {
  r: number;
  g: number;
  b: number;
}

/**
 * Couleur du fond si le bord de la photo est uni, sinon null. `pixels` : valeurs RVB brutes, ligne
 * par ligne (`canaux` valeurs par pixel). On lit une bande d'environ 1 % de la photo sur les quatre
 * bords : uni quand 97 % de ses points sont à moins de `tolerance` de la couleur médiane.
 */
export function fondUni(pixels: Uint8Array | Buffer, largeur: number, hauteur: number, canaux = 3, tolerance = 18): Couleur | null {
  if (largeur < 8 || hauteur < 8 || canaux < 3) return null;
  const bande = Math.max(2, Math.round(Math.min(largeur, hauteur) * 0.01));
  const pas = Math.max(1, Math.round(Math.max(largeur, hauteur) / 400));
  const points: Couleur[] = [];
  const lire = (x: number, y: number) => {
    const i = (y * largeur + x) * canaux;
    points.push({ r: pixels[i], g: pixels[i + 1], b: pixels[i + 2] });
  };
  for (let y = 0; y < hauteur; y += pas) {
    const bord = y < bande || y >= hauteur - bande;
    if (bord) for (let x = 0; x < largeur; x += pas) lire(x, y);
    else
      for (let d = 0; d < bande; d += 1) {
        lire(d, y);
        lire(largeur - 1 - d, y);
      }
  }
  const mediane = (c: keyof Couleur) => {
    const v = points.map((p) => p[c]).sort((a, b) => a - b);
    return v[Math.floor(v.length / 2)];
  };
  const fond = { r: mediane("r"), g: mediane("g"), b: mediane("b") };
  const proches = points.filter((p) => Math.max(Math.abs(p.r - fond.r), Math.abs(p.g - fond.g), Math.abs(p.b - fond.b)) <= tolerance).length;
  return proches / points.length >= 0.97 ? fond : null;
}

/**
 * Marges à ajouter pour passer en portrait 2:3 sans rien couper : en haut et en bas pour une photo
 * plus large, à gauche et à droite pour une photo plus étroite. Aucune marge quand la photo est déjà
 * en portrait 2:3, à 2 % près.
 */
export function margesPortrait(largeur: number, hauteur: number): { top: number; bottom: number; left: number; right: number } {
  const aucune = { top: 0, bottom: 0, left: 0, right: 0 };
  const ratio = largeur / hauteur;
  if (Math.abs(ratio - RATIO_PORTRAIT) / RATIO_PORTRAIT <= 0.02) return aucune;
  if (ratio > RATIO_PORTRAIT) {
    const total = Math.round(largeur / RATIO_PORTRAIT) - hauteur;
    return { ...aucune, top: Math.floor(total / 2), bottom: Math.ceil(total / 2) };
  }
  const total = Math.round(hauteur * RATIO_PORTRAIT) - largeur;
  return { ...aucune, left: Math.floor(total / 2), right: Math.ceil(total / 2) };
}
