import { identity } from "@/content/brand/identity";
import { DEFAULT_LOCALE, INTL_LOCALE, type Locale } from "@/lib/i18n/routing";

/**
 * Formats de la Maison dans chaque langue : le français par défaut (« 70 € », « 9,90 € », « 6 septembre
 * 2026 »), l'anglais britannique sous /en (« €70 », « 6 September 2026 »). La devise reste
 * toujours l'euro.
 */
const intlOf = (locale: Locale) => (locale === DEFAULT_LOCALE ? identity.locale : INTL_LOCALE[locale]);
const memo = <T>(make: (locale: Locale) => T) => {
  const made = new Map<Locale, T>();
  return (locale: Locale): T => {
    let f = made.get(locale);
    if (!f) made.set(locale, (f = make(locale)));
    return f;
  };
};

const euroCents = memo((l) => new Intl.NumberFormat(intlOf(l), { style: "currency", currency: identity.currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const euroRonds = memo((l) => new Intl.NumberFormat(intlOf(l), { style: "currency", currency: identity.currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }));

/**
 * Montant en centimes → « 70 € » (« €70 » en anglais) pour un compte rond, « 9,90 € » sinon : plus
 * de « ,00 » inutile (décision du 13/12, à la place du format « 70,00 € » des maquettes). Les pièces
 * comptables (factures, avoirs, paiements) gardent toujours leurs centimes : `{ centimes: true }`.
 * Les espaces fines insécables d'Intl (absentes de nos polices) deviennent des espaces insécables.
 */
export function formatPrice(cents: number, locale: Locale = DEFAULT_LOCALE, { centimes = false }: { centimes?: boolean } = {}): string {
  const f = !centimes && cents % 100 === 0 ? euroRonds(locale) : euroCents(locale);
  return f.format(cents / 100).replace(/[\u202f ]/g, "\u00a0");
}

const dateLong = memo((l) => new Intl.DateTimeFormat(intlOf(l), { day: "numeric", month: "long", year: "numeric" }));
const dateMonth = memo((l) => new Intl.DateTimeFormat(intlOf(l), { month: "long", year: "numeric" }));

export function formatDate(iso: string, locale: Locale = DEFAULT_LOCALE): string {
  return dateLong(locale).format(new Date(iso));
}

/**
 * Période en clair, sans répéter ce qui est commun aux deux dates ni tiret : « le 2 novembre 2026 »,
 * « du 4 au 11 novembre 2026 », « du 26 octobre au 2 novembre 2026 », « du 28 décembre 2026 au
 * 4 janvier 2027 ». En français (l'Atelier) ; jour, mois et année lus avec la même règle que formatDate.
 */
export function formatDateRange(fromIso: string, toIso: string): string {
  const to = formatDate(toIso);
  if (formatDate(fromIso) === to) return `le ${to}`;
  const parts = (iso: string) => Object.fromEntries(dateLong(DEFAULT_LOCALE).formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  const a = parts(fromIso);
  const b = parts(toIso);
  const from = a.year !== b.year ? formatDate(fromIso) : a.month !== b.month ? `${a.day} ${a.month}` : a.day;
  return `du ${from} au ${to}`;
}

export function formatMonth(iso: string, locale: Locale = DEFAULT_LOCALE): string {
  return dateMonth(locale).format(new Date(iso.length === 7 ? `${iso}-01` : iso));
}

/** Chiffres romains pour les numéros d'étapes et d'édition éventuels */
export function roman(n: number): string {
  const map: [number, string][] = [
    [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let out = "";
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}

export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’']/g, "-")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
