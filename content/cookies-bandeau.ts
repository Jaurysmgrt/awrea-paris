/**
 * Textes du bandeau cookies (components/consent/CookieBanner.tsx), en français et en anglais : sous
 * /en, une visiteuse choisit ses cookies dans sa langue (visite du 07/12). Les catégories et leurs
 * outils viennent de l'inventaire unique, content/fr/cookies.ts ; seuls leurs mots changent ici.
 */
import type { Locale } from "@/lib/customers/types";
import { categoriesActives, plateformesEn, type CookieCategoryInfo } from "@/content/fr/cookies";

export interface TextesBandeau {
  titre: string;
  texte: string;
  politique: string;
  legende: string;
  refuser: string;
  accepter: string;
  enregistrer: string;
  personnaliser: string;
}

export const bandeauCookies: Record<Locale, TextesBandeau> = {
  fr: {
    titre: "Cookies",
    texte:
      "Les cookies nécessaires font fonctionner le site. Avec votre accord, d’autres mesurent l’audience, personnalisent votre visite et nous aident à faire connaître la maison. Vous pouvez changer d’avis à tout moment depuis « Gérer mes cookies », en bas de chaque page.",
    politique: "Politique cookies",
    legende: "Choisir les cookies par catégorie",
    refuser: "Tout refuser",
    accepter: "Tout accepter",
    enregistrer: "Enregistrer mes choix",
    personnaliser: "Personnaliser",
  },
  en: {
    titre: "Cookies",
    texte:
      "Essential cookies keep the site working. With your consent, others measure visits, tailor your visit and help us make the Maison known. You can change your mind at any time from “Manage cookies”, at the foot of every page.",
    politique: "Cookie policy",
    legende: "Choose cookies by category",
    refuser: "Refuse all",
    accepter: "Accept all",
    enregistrer: "Save my choices",
    personnaliser: "Customise",
  },
};

const categoriesEn: Record<string, Pick<CookieCategoryInfo, "label" | "summary">> = {
  necessary: {
    label: "Essential",
    summary: "Your bag, signing in to your account, security and remembering your choices. Always on, as the site cannot work without them.",
  },
  analytics: {
    label: "Analytics",
    summary: "Counting visits and the pieces viewed, in aggregate, to improve the site.",
  },
  personalization: {
    label: "Personalisation",
    summary: "Remembering the pieces you have looked at, to offer you a selection, a welcome and reminders that suit you.",
  },
  advertising: {
    label: "Advertising",
    summary: plateformesEn
      ? `Measuring how our campaigns on ${plateformesEn} perform, and showing you our pieces there.`
      : "Measuring how our campaigns perform, and showing you our pieces there.",
  },
};

/** Catégories proposées dans le bandeau, dans la langue de la page. */
export function categoriesDuBandeau(locale: Locale): CookieCategoryInfo[] {
  return locale === "en" ? categoriesActives.map((c) => ({ ...c, ...categoriesEn[c.key] })) : categoriesActives;
}
