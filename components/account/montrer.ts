/**
 * Une étape du compte vient de remplacer l'autre : elle vient à l'écran, sous l'en-tête, et son titre
 * prend le curseur (lu par les lecteurs d'écran). Sans cela, la page restait là où l'on avait touché
 * le bouton, et « Bonjour » passait au-dessus de l'écran.
 */
export function montrer(etape: HTMLElement | null) {
  etape?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  etape?.scrollIntoView({ block: "start" });
}
