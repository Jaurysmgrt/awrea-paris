/**
 * Miroir TypeScript des couleurs de styles/tokens.css, pour les contextes sans CSS :
 * métadonnées, e-mails, images Open Graph, factures.
 * `npm run audit:tokens` vérifie que ces valeurs restent identiques au CSS.
 */
export const palette = {
  ink: "#0a0a0a", // noir
  ivory: "#ffffff", // blanc (blanc pur depuis le 20/12, blanc cassé #f7f6f3 auparavant)
  pearl: "#e4e2dd", // gris pierre
  taupe: "#8c8780", // gris taupe (grands textes, fonds noirs)
  taupeDeep: "#66635e", // taupe des petits textes sur fond clair (contraste AA)
} as const;

/**
 * Polices des e-mails, comme sur le site, servies par le site (/fonts) et déclarées dans l'e-mail
 * (Apple Mail et iOS les chargent ; Gmail et Outlook les ignorent et prennent le repli).
 * `display` : titres en Cormorant Garamond (grands titres de 28 px et plus en Light, droite, 300 ;
 * petits titres en Italic, 400 ; demande du 07/12, à la place de Fraunces), repli sur Georgia. `text` : textes, boutons et
 * étiquettes en Mulish Regular (choix de la créatrice du 28/11 : Mulish partout), repli sur Helvetica
 * Neue, Helvetica, puis Arial.
 */
export const fontStacks = {
  display: "'Cormorant Garamond', Georgia, serif",
  text: "'Mulish', 'Helvetica Neue', Helvetica, Arial, sans-serif",
} as const;
