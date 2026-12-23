/** Ce que l'en-tête montre d'une cliente connectée (lib/customers/compte-ouvert.ts). */
import type { CustomerProfile } from "./types";

export interface CompteOuvert {
  prenom: string | null;
}

/** Le prénom à montrer, s'il est connu ; `null` tant que le compte n'est pas créé (conditions à accepter). */
export function compteAMontrer(profile: Pick<CustomerProfile, "firstName" | "termsAcceptedAt"> | null | undefined): CompteOuvert | null {
  return profile?.termsAcceptedAt ? { prenom: profile.firstName?.trim() || null } : null;
}
