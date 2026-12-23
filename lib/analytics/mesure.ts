/**
 * Mesure de la Maison, partie sans stockage : étapes du parcours comptées (visite et sa provenance,
 * ajout au panier, paiement commencé), forme exacte d'un envoi à /api/track et taux de commande du
 * rapport du lundi. Des totaux seulement, pour toutes les visites (23/12, « fais en sorte que ça
 * fonctionne ») : rien n'est déposé dans le navigateur ni relié à une personne.
 * Compteurs : lib/agents/analytics.ts.
 */
import { z } from "zod";

export const ETAPES = ["visite", "panier", "paiement"] as const;
export type Etape = (typeof ETAPES)[number];

/** D'où viennent les visites, en quelques familles : un compteur chacune, jamais l'adresse exacte. */
export const PROVENANCES = ["direct", "instagram", "facebook", "tiktok", "pinterest", "google", "moteurs", "ia", "lettre", "publicite", "autre"] as const;
export type Provenance = (typeof PROVENANCES)[number];

export const PROVENANCE_LABELS: Record<Provenance, string> = {
  direct: "Adresse tapée ou favori",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  pinterest: "Pinterest",
  google: "Google",
  moteurs: "Autre moteur de recherche",
  ia: "Assistant IA (ChatGPT, Claude)",
  lettre: "Lettre de la Maison",
  publicite: "Publicité",
  autre: "Autre site",
};

const FAMILLES: Record<string, Provenance> = { bing: "moteurs", duckduckgo: "moteurs", chatgpt: "ia", perplexity: "ia", claude: "ia", newsletter: "lettre", lettre: "lettre" };

/** Famille d'un canal lu par components/analytics/source.ts (« instagram », « meta-ads », « vogue.fr »…). */
export function provenanceDe(canal: string): Provenance {
  if (canal.endsWith("-ads")) return "publicite";
  if (Object.hasOwn(FAMILLES, canal)) return FAMILLES[canal];
  return (PROVENANCES as readonly string[]).includes(canal) ? (canal as Provenance) : "autre";
}

/** Une vue de fiche produit, ou une étape du parcours (et la pièce mise au panier) ; rien d'autre (aucune donnée personnelle). */
export const MesureSchema = z.union([
  z.object({ handle: z.string().min(1).max(120) }).strict(),
  z.object({ etape: z.literal("visite"), provenance: z.enum(PROVENANCES).optional() }).strict(),
  z.object({ etape: z.literal("panier"), handle: z.string().min(1).max(120).optional() }).strict(),
  z.object({ etape: z.literal("paiement") }).strict(),
]);
export type Mesure = z.infer<typeof MesureSchema>;

/** Taux de commande : commandes rapportées aux visites, en pour cent avec une décimale. */
export function tauxDeCommande(commandes: number, visites: number): string | null {
  if (!visites) return null;
  return `${(Math.round((commandes / visites) * 1000) / 10).toLocaleString("fr-FR")} %`;
}

/**
 * Pièces du catalogue et pièces déjà comptées qui l'ont quitté (nom gardé). Un catalogue vide est une
 * lecture manquée : rien n'est alors dit « retiré ».
 */
export function piecesSuivies(connues: Record<string, string>, catalogue: { handle: string; title: string }[]) {
  const noms = { ...connues, ...Object.fromEntries(catalogue.map((p) => [p.handle, p.title])) };
  return Object.entries(noms).map(([handle, title]) => ({ handle, title, retiree: catalogue.length > 0 && !catalogue.some((p) => p.handle === handle) }));
}
