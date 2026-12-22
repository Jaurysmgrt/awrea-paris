/**
 * Boutons « Continuer avec Google » et « Continuer avec Apple » : montrés seulement quand la
 * connexion est réellement activée dans Supabase (22/12 : le bouton Google menait à une page d'erreur,
 * « provider is not enabled »). Supabase le dit à son adresse publique `/auth/v1/settings` ; dès que
 * Google y est activé, le bouton paraît seul sur le site, sans nouvelle mise en ligne.
 *
 * Réponse gardée une minute. Supabase injoignable ou réponse illisible : aucun bouton, l'adresse
 * e-mail reste proposée.
 */
export const FOURNISSEURS = ["google", "apple"] as const;
export type Fournisseur = (typeof FOURNISSEURS)[number];

const DUREE_MS = 60_000;
const DELAI_MS = 3_000;

/** Fournisseurs activés d'après la réponse de Supabase (`{ external: { google: true, … } }`). */
export function fournisseursDe(reglages: unknown): Fournisseur[] {
  const externes = (reglages as { external?: Record<string, unknown> } | null)?.external;
  return externes && typeof externes === "object" ? FOURNISSEURS.filter((f) => externes[f] === true) : [];
}

/** Lecture des fournisseurs activés, gardée une minute par serveur. */
export function lecteurFournisseurs(o: { url: string; cle: string; fetch?: typeof fetch; maintenant?: () => number }) {
  const maintenant = o.maintenant ?? Date.now;
  let garde: { liste: Fournisseur[]; jusqua: number } | null = null;
  return async (): Promise<Fournisseur[]> => {
    if (!o.url || !o.cle) return [];
    if (garde && garde.jusqua > maintenant()) return garde.liste;
    const liste = await (o.fetch ?? fetch)(`${o.url.replace(/\/$/, "")}/auth/v1/settings`, {
      headers: { apikey: o.cle },
      cache: "no-store",
      signal: AbortSignal.timeout(DELAI_MS),
    })
      .then(async (r) => (r.ok ? fournisseursDe(await r.json()) : []))
      .catch(() => []);
    garde = { liste, jusqua: maintenant() + DUREE_MS };
    return liste;
  };
}
