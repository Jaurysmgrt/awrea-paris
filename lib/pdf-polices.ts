/**
 * Réglage des polices de tous les PDF (factures, avoirs, bordereaux, étiquettes) : seulement les lettres
 * utiles, et des chiffres droits, tous à la hauteur des capitales (`lnum`). Les chiffres d'origine de
 * Cormorant Garamond montent et descendent, le 1 s'y lit comme un I (la créatrice, 22/12 : « pas
 * lisible et pas belle »).
 */
export const POLICE_PDF = { subset: true, features: { lnum: true } };
