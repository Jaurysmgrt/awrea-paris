/**
 * Clientes de l'Atelier (lot 3 de la refonte) : catégorie d'activité, recherche, anniversaires,
 * âges et villes, en règles pures partagées par les pages Clientes et Statistiques et les tests unitaires. La catégorie vient
 * des seules commandes réelles : rien n'est deviné.
 */
import { jourDeParis, sansAccents } from "@/lib/admin/commandes";
import { lireAnniversaire } from "@/lib/customers/anniversaire";
import type { Lieu } from "@/lib/crm/regles";
import { shop } from "@/content/settings";

export type CategorieActivite = "sans-commande" | "nouvelle" | "reguliere" | "fidele" | "inactive";

/** Au-delà d'un an sans commande, une cliente est inactive (quelle que soit son histoire). */
export const JOURS_INACTIVE = 365;

export const CATEGORIES: readonly { id: CategorieActivite; label: string; regle: string }[] = [
  { id: "nouvelle", label: "Nouvelles", regle: "une commande" },
  { id: "reguliere", label: "Régulières", regle: "deux ou trois commandes" },
  { id: "fidele", label: "Fidèles", regle: "quatre commandes ou plus" },
  { id: "inactive", label: "Inactives", regle: "aucune commande depuis un an" },
  { id: "sans-commande", label: "Sans commande", regle: "un compte ou une inscription, pas encore de commande" },
];

export const LIBELLE_CATEGORIE: Record<CategorieActivite, string> = {
  "sans-commande": "Sans commande",
  nouvelle: "Nouvelle",
  reguliere: "Régulière",
  fidele: "Fidèle",
  inactive: "Inactive",
};

export const estCategorie = (v: unknown): v is CategorieActivite => CATEGORIES.some((c) => c.id === v);

export function categorieActivite(c: { ordersCount: number; lastOrderAt: string | null }, maintenant: Date): CategorieActivite {
  if (c.ordersCount <= 0) return "sans-commande";
  const derniere = c.lastOrderAt ? new Date(c.lastOrderAt).getTime() : NaN;
  if (Number.isFinite(derniere) && maintenant.getTime() - derniere > JOURS_INACTIVE * 86_400_000) return "inactive";
  if (c.ordersCount === 1) return "nouvelle";
  return c.ordersCount <= 3 ? "reguliere" : "fidele";
}

interface ClienteCherchable {
  email: string;
  firstName: string | null;
  lastName: string | null;
  ordersCount: number;
  lastOrderAt: string | null;
  telephone?: string | null;
  lieu?: Lieu | null;
}

/** Un téléphone se trouve avec ou sans espaces, écrit en 06 comme en +33. */
const numeros = (telephone: string | null | undefined) => {
  const n = (telephone ?? "").replace(/\D/g, "").replace(/^33(?=\d{9}$)/, "0");
  return /^0\d{9}$/.test(n) ? `${n} 33${n.slice(1)}` : n;
};

export function filtrerClientes<C extends ClienteCherchable>(clientes: readonly C[], f: { q?: string; categorie?: CategorieActivite | "toutes" }, maintenant: Date): C[] {
  const q = sansAccents(f.q ?? "").replace(/(^|\s)\+(?=\d)/g, "$1");
  return clientes.filter((c) => {
    if (f.categorie && f.categorie !== "toutes" && categorieActivite(c, maintenant) !== f.categorie) return false;
    if (!q) return true;
    const champs = [c.email, c.firstName ?? "", c.lastName ?? "", c.lieu?.ville ?? "", c.lieu?.codePostal ?? "", numeros(c.telephone)].map(sansAccents).join(" ");
    return q.split(/\s+/).every((mot) => champs.includes(mot));
  });
}

export function compterParCategorie<C extends { ordersCount: number; lastOrderAt: string | null }>(clientes: readonly C[], maintenant: Date): Record<CategorieActivite, number> {
  const n = Object.fromEntries(CATEGORIES.map((c) => [c.id, 0])) as Record<CategorieActivite, number>;
  for (const c of clientes) n[categorieActivite(c, maintenant)]++;
  return n;
}

// ------------------------------------------------------------------ anniversaire et ville

/** Un anniversaire s'annonce trente jours avant : le temps d'écrire un mot. */
const JOURS_ANNONCE = 30;

/** Jours avant son prochain anniversaire, au calendrier de Paris (0 : aujourd'hui) ; null sans date. */
export function joursAvantAnniversaire(iso: string | null | undefined, maintenant: Date): number | null {
  const a = lireAnniversaire(iso);
  if (!a) return null;
  const [annee, mois, jour] = jourDeParis(maintenant).split("-").map(Number);
  const aujourdhui = Date.UTC(annee, mois - 1, jour);
  // née un 29 février : le 28 les années ordinaires
  const en = (an: number) => Date.UTC(an, a.mois - 1, Math.min(a.jour, new Date(Date.UTC(an, a.mois, 0)).getUTCDate()));
  const prochain = en(annee) >= aujourdhui ? en(annee) : en(annee + 1);
  return Math.round((prochain - aujourdhui) / 86_400_000);
}

/** « aujourd’hui », « demain », « dans 12 jours » ; null s'il est encore loin. */
export function annonceAnniversaire(iso: string | null | undefined, maintenant: Date): string | null {
  const n = joursAvantAnniversaire(iso, maintenant);
  if (n === null || n > JOURS_ANNONCE) return null;
  return n === 0 ? "aujourd’hui" : n === 1 ? "demain" : `dans ${n} jours`;
}

// ------------------------------------------------------------------ âge

/** Âge aujourd'hui, au calendrier de Paris ; null quand l'année n'a pas été donnée. */
export function ageDe(iso: string | null | undefined, maintenant: Date): number | null {
  const a = lireAnniversaire(iso);
  if (!a?.annee) return null;
  const [annee, mois, jour] = jourDeParis(maintenant).split("-").map(Number);
  return annee - a.annee - (mois < a.mois || (mois === a.mois && jour < a.jour) ? 1 : 0);
}

const TRANCHES_AGE = [
  { label: "Moins de 25 ans", avant: 25 },
  { label: "25 à 34 ans", avant: 35 },
  { label: "35 à 44 ans", avant: 45 },
  { label: "45 à 54 ans", avant: 55 },
  { label: "55 ans et plus", avant: Infinity },
] as const;

/** Statistiques : combien de clientes par tranche d'âge, et leur âge moyen ; seulement celles qui ont donné leur année. */
export function agesDesClientes(anniversaires: readonly (string | null)[], maintenant: Date) {
  const ages = anniversaires.map((iso) => ageDe(iso, maintenant)).filter((n): n is number => n !== null);
  return {
    total: anniversaires.length,
    connus: ages.length,
    moyen: ages.length ? Math.round(ages.reduce((n, age) => n + age, 0) / ages.length) : null,
    tranches: TRANCHES_AGE.map(({ label, avant }, i) => ({ label, nombre: ages.filter((age) => age < avant && age >= (TRANCHES_AGE[i - 1]?.avant ?? 0)).length })),
  };
}

export const nomDuPays = (code: string): string => shop.countries.find((c) => c.code === code)?.name ?? code;

/** « 75002 Paris », le pays en plus quand ce n'est pas la France. */
export const lieuEnMots = (l: Lieu): string => `${l.codePostal} ${l.ville}${l.pays && l.pays !== "FR" ? `, ${nomDuPays(l.pays)}` : ""}`.trim();
