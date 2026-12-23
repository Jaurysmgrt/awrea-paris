/**
 * Accord du nom d'une pièce : « La robe Aria » et « Le body Aura » ne s'accordent pas pareil. À part
 * des composants pour être vérifié seul (tests unitaires). Sans article reconnu, on dit « la pièce »,
 * donc au féminin.
 */
export const pieceAuMasculin = (titre: string): boolean => /^(?:le|un)\s/i.test(titre.trim());
