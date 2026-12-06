/**
 * Mesure de la Maison, partie sans stockage : étapes du parcours comptées (visite, ajout au panier,
 * paiement commencé), forme exacte d'un envoi à /api/track et taux de commande du rapport du lundi.
 * Compteurs : lib/agents/analytics.ts.
 */
import { z } from "zod";

export const ETAPES = ["visite", "panier", "paiement"] as const;
export type Etape = (typeof ETAPES)[number];

/** Une vue de fiche produit, ou une étape du parcours ; rien d'autre (aucune donnée personnelle). */
export const MesureSchema = z.union([z.object({ handle: z.string().min(1).max(120) }).strict(), z.object({ etape: z.enum(ETAPES) }).strict()]);

/** Taux de commande : commandes rapportées aux visites, en pour cent avec une décimale. */
export function tauxDeCommande(commandes: number, visites: number): string | null {
  if (!visites) return null;
  return `${(Math.round((commandes / visites) * 1000) / 10).toLocaleString("fr-FR")} %`;
}
