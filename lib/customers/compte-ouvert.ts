/**
 * La cliente connectée, côté navigateur (23/12 : « quand on est sur le site, on ne se rend pas compte
 * qu'on est connecté »). Dans l'en-tête, l'icône de compte se remplit et son prénom s'écrit à côté ;
 * le menu du téléphone la salue.
 *
 * Rien n'est demandé au site pour une visiteuse sans compte : l'indice non sensible
 * `awrea_signed_in` dit seulement qu'une session existe. Le prénom est lu une fois
 * (/api/account/nom), gardé pour la durée de la visite (stockage de session `awrea_compte`), et
 * effacé à la déconnexion. Petit magasin externe lu par useSyncExternalStore : le rendu serveur part
 * d'une visiteuse sans compte, sans écart à l'hydratation.
 */
import { useEffect, useSyncExternalStore } from "react";
import type { CompteOuvert } from "./compte-montre";

const CLE = "awrea_compte";
const ecoutes = new Set<() => void>();
let courant: CompteOuvert | null | undefined;
let lecture: Promise<void> | null = null;

const connectee = () => /(?:^|; )awrea_signed_in=1/.test(document.cookie);

function memoire(): CompteOuvert | null {
  if (!connectee()) return null;
  try {
    const j = JSON.parse(sessionStorage.getItem(CLE) ?? "null") as Partial<CompteOuvert> | null;
    return j ? { prenom: typeof j.prenom === "string" ? j.prenom : null } : null;
  } catch {
    return null;
  }
}

function instantane(): CompteOuvert | null {
  if (courant === undefined) courant = memoire();
  return courant;
}

/** Compte ouvert, prénom modifié, ou `null` à la déconnexion : l'en-tête suit aussitôt. */
export function noterCompte(compte: CompteOuvert | null) {
  courant = compte;
  try {
    if (compte) sessionStorage.setItem(CLE, JSON.stringify(compte));
    else sessionStorage.removeItem(CLE);
  } catch {
    /* stockage indisponible : vaut pour la page en cours */
  }
  for (const e of ecoutes) e();
}

function lire() {
  if (instantane() || !connectee()) return;
  lecture ??= fetch("/api/account/nom", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<{ compte: CompteOuvert | null }>) : { compte: null }))
    .then((j) => {
      if (j.compte && connectee()) noterCompte(j.compte);
    })
    .catch(() => {})
    .finally(() => {
      lecture = null;
    });
}

function abonner(suite: () => void) {
  ecoutes.add(suite);
  return () => {
    ecoutes.delete(suite);
  };
}

/** `null` sans compte ouvert (et le temps de la première lecture). */
export function useCompteOuvert(): CompteOuvert | null {
  const compte = useSyncExternalStore(abonner, instantane, () => null);
  useEffect(lire, []);
  return compte;
}
