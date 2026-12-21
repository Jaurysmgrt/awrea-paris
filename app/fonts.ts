/**
 * Polices du site, servies par le site lui-même (fichiers WOFF2 dans styles/fonts, licence SIL Open
 * Font License jointe, aucun appel à Google Fonts). Sous-ensemble latin (français et anglais
 * complets : accents, ligatures, guillemets, espaces insécables, euro).
 *
 * - Titres : Cormorant Garamond (SIL OFL, Christian Thalmann), à la demande du 07/12 : Fraunces
 *   (« POLICE GRANDS TITRES » et « POLICE TITRES », cahier du 27/10) faisait « un peu manuscrite ».
 *   Grands titres (28 px et plus) en Cormorant Garamond Light, droite, graisse 300 ; petits titres
 *   (25 px : questions de la FAQ, lettres, signatures) en Cormorant Garamond Italic, graisse 400.
 *   Faces statiques tirées de la police variable de Google Fonts, réduites aux mêmes caractères que
 *   Fraunces. Les deux faces forment une seule famille : le style et la graisse choisissent la face
 *   (--font-style-title et --font-weight-title, --font-style-display ; styles/tokens.css). Son œil
 *   est plus petit que celui de Fraunces : agrandie de 12 % (size-adjust), ses capitales ont la
 *   hauteur de celles de Fraunces et les tailles et interlignages des titres ne changent pas.
 * - Textes, navigation, menus, boutons, formulaires, petits textes : Mulish Regular (400), pour toutes
 *   les clientes (iPhone, Mac, Windows, Android). Choix de la créatrice du 28/11 : Mulish partout,
 *   Avenir Next (demandée le 23/11) demandant une licence web payante ; aucune autre police n'est
 *   appelée pour les textes (--font-body, styles/tokens.css). Graisse 400 partout, sauf les entrées du
 *   menu en Mulish Light (300, demande du 14/12 : « même les petits titres sont en gras ») ; le
 *   navigateur n'imite jamais un gras ni un italique (`font-synthesis: none`, styles/base.css).
 *
 * Cormorant Garamond Regular (textes jusqu'au 22/11) reste dans le dépôt pour les factures et
 * étiquettes PDF (assets/pdf) et les e-mails déjà envoyés (public/fonts), comme les deux faces de
 * Fraunces (public/fonts, e-mails envoyés avant le 07/12).
 *
 * La police du logo (Croisan, licence personnelle) n'est jamais chargée : le logo s'affiche à
 * partir des fichiers officiels (content/brand/assets.ts).
 *
 * Le nom de chaque constante devient le nom de la famille dans le CSS (« cormorant », « mulish ») :
 * tests/e2e/homogeneite.spec.ts s'en sert pour vérifier qu'aucune autre police n'apparaît. Pour
 * remplacer un fichier, garder le même nom de constante et de variable.
 */
import localFont from "next/font/local";

/** Titres : très grands, interlignage serré ; grands titres droits et fins, petits titres en italique. */
export const cormorant = localFont({
  src: [
    { path: "../styles/fonts/cormorant-garamond-latin-300.woff2", weight: "300", style: "normal" },
    { path: "../styles/fonts/cormorant-garamond-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-cormorant",
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
  adjustFontFallback: "Times New Roman",
  declarations: [{ prop: "size-adjust", value: "112%" }],
});

/**
 * Textes : Mulish Regular (SIL OFL, The Mulish Project Authors, fichier du paquet @fontsource/mulish,
 * sous-ensemble latin de Google Fonts). Préchargée comme la police des titres : toutes les pages l'emploient, sur
 * tous les appareils. Le sous-ensemble est déclaré (unicode-range) : un caractère qu'il n'a pas vient
 * du repli système sans empattement, sans téléchargement inutile.
 */
export const mulish = localFont({
  src: [
    { path: "../styles/fonts/mulish-latin-400.woff2", weight: "400", style: "normal" },
    // entrées du menu (14/12), même paquet, même sous-ensemble
    { path: "../styles/fonts/mulish-latin-300.woff2", weight: "300", style: "normal" },
    // liens dans une phrase (21/12 : « je veux pas de trait, change plutôt la graisse »), même paquet
    { path: "../styles/fonts/mulish-latin-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-mulish",
  display: "swap",
  preload: true,
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
  declarations: [
    {
      prop: "unicode-range",
      value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

export const fontVariables = [cormorant.variable, mulish.variable].join(" ");
