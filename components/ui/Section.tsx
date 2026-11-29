type Theme = "ink" | "ivory";

/**
 * Section de page : blanche (« ivory », par défaut) ou noire (« ink »), en alternance (décision du
 * 28/11 : deux couleurs, aucune autre). Deux sections voisines n'ont jamais la même couleur ; si
 * elles doivent l'avoir, la seconde porte la classe « section--suite » (un filet noir les sépare).
 * Le mode Nuit les inverse (styles/tokens.css).
 */
export function Section({
  theme = "ivory",
  as: Tag = "section",
  className,
  children,
  id,
  labelledBy,
  ...rest
}: {
  theme?: Theme;
  as?: "section" | "div" | "header" | "footer" | "aside" | "article";
  className?: string;
  children: React.ReactNode;
  id?: string;
  labelledBy?: string;
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag data-theme={theme} className={`scene ${className ?? ""}`} id={id} aria-labelledby={labelledBy} {...rest}>
      {children}
    </Tag>
  );
}
