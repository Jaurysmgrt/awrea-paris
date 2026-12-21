/**
 * Préparation d'une photo de pièce déposée dans l'Atelier (demande du 21/12 : « je veux mettre la
 * photo et ça la met à la bonne dimension, dans une bonne qualité »). Faite une fois, au dépôt :
 *  - remise à l'endroit (photos de téléphone) et fond blanc sous les parties transparentes ;
 *  - portrait 2:3 : une photo sur fond uni est prolongée de son fond (`cadrage-photo.ts`) ;
 *  - grande taille nette (2 400 px de haut au plus, rééchantillonnage soigné, WebP de qualité 88) et
 *    une copie de 960 px de large pour les téléphones et les listes, qui chargent ainsi vite ;
 *  - les informations cachées de l'appareil (lieu de la prise de vue) ne sont jamais gardées.
 */
import "server-only";
import sharp from "sharp";
import { fondUni, margesPortrait } from "./cadrage-photo";

/** Plus grand côté de la photo gardée : nette en grand sur un écran d'ordinateur et à la loupe. */
const COTE_MAX = 2400;
/** Largeur de la copie légère (téléphones, cartes des listes, menu). */
export const LARGEUR_LEGERE = 960;

export interface PhotoPreparee {
  data: Buffer;
  width: number;
  height: number;
}

export async function preparerPhotoPiece(entree: Buffer): Promise<{ photo: PhotoPreparee; legere: PhotoPreparee | null; prolongee: boolean }> {
  const { data, info } = await sharp(entree, { failOn: "error" }).rotate().flatten({ background: "#ffffff" }).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const brute = { raw: { width: info.width, height: info.height, channels: info.channels } } as const;
  const fond = fondUni(data, info.width, info.height, info.channels);
  const marges = margesPortrait(info.width, info.height);
  const prolongee = Boolean(fond) && marges.top + marges.bottom + marges.left + marges.right > 0;
  // le cadrage d'abord, en pleine taille, puis une seule réduction
  const cadree = prolongee ? await sharp(data, brute).extend({ ...marges, background: fond! }).raw().toBuffer({ resolveWithObject: true }) : { data, info };
  const source = () => sharp(cadree.data, { raw: { width: cadree.info.width, height: cadree.info.height, channels: cadree.info.channels } });
  const grande = await source()
    .resize({ width: COTE_MAX, height: COTE_MAX, fit: "inside", withoutEnlargement: true, kernel: "lanczos3" })
    .webp({ quality: 88, effort: 5, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });
  const photo = { data: grande.data, width: grande.info.width, height: grande.info.height };
  const legere =
    photo.width > LARGEUR_LEGERE
      ? await source()
          .resize({ width: LARGEUR_LEGERE, kernel: "lanczos3" })
          .webp({ quality: 82, effort: 5, smartSubsample: true })
          .toBuffer({ resolveWithObject: true })
          .then((r) => ({ data: r.data, width: r.info.width, height: r.info.height }))
      : null;
  return { photo, legere, prolongee };
}
