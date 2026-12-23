/**
 * Accueil d'un compte qui vient de s'ouvrir, une seule fois, quel que soit le chemin (code reçu par
 * e-mail, Google) : la fiche de cette adresse note le compte, la case « lettre » cochée à la création
 * abonne (l'adresse vient d'être vérifiée), l'e-mail de bienvenue se prépare, et l'Atelier est prévenu. Jusqu'au 23/12, un
 * compte ouvert avec Google n'était pas accueilli.
 */
import "server-only";
import { accountCopy } from "@/content/fr/account";
import { signaler } from "@/lib/admin/push";
import { abonnerDepuisCompte, noterCompte } from "@/lib/crm";
import { onCustomerCreated } from "@/lib/marketing/flows";
import type { CustomerProfile } from "./types";

/** Un compte créé il y a moins d'une heure est nouveau : l'espace le dit (« Votre compte est créé »). */
const NOUVEAU_MS = 60 * 60 * 1000;
export const compteNouveau = (p: Pick<CustomerProfile, "createdAt">, maintenant = Date.now()) => maintenant - Date.parse(p.createdAt) < NOUVEAU_MS;

export async function accueillirCompte(profile: CustomerProfile): Promise<void> {
  // déjà noté dans la fiche : déjà accueilli
  if (!(await noterCompte(profile.email).catch((e) => (console.error("[compte] fiche", e), true)))) return;
  if (profile.marketingEmail) await abonnerDepuisCompte(profile.email, accountCopy.login.marketing).catch((e) => console.error("[compte] lettre", e));
  await onCustomerCreated(profile).catch((e) => console.error("[compte] bienvenue", e));
  // ni nom ni adresse : la notification s'affiche sur l'écran verrouillé
  await signaler({ type: "compte", titre: "Nouveau compte", texte: "Une cliente vient de créer son compte sur le site.", chemin: `/clientes/${encodeURIComponent(profile.id)}`, etiquette: `compte-${profile.id}` });
}
