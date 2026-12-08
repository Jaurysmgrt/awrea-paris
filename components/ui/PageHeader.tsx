import { Breadcrumbs } from "./Breadcrumbs";
import { Section } from "./Section";
import { SplitTitle } from "./SplitTitle";

/**
 * En-tête de page commun : fil d'Ariane, surtitre, H1 unique écrit au chargement, chapeau.
 * Langage des maquettes (« Contact », « Mentions légales », « Collection Hypnotic Lace ») : un
 * très grand titre en Cormorant Garamond italique, centré par défaut ; le chapeau garde son alignement à gauche
 * et sa mesure, sa colonne est centrée sous le titre.
 * « giant » : pages éditoriales, où le titre devient une affiche (encore plus grand).
 * « align="left" » : titre au fer à gauche, quand une photo ou un formulaire l'accompagne.
 * « leadCentre » : le chapeau se centre lui aussi, sur l'axe du titre, dans une colonne d'environ
 * 650 px (page « À la demande », dossier de la créatrice du 02/11).
 * « tient » : nombre de signes du plus long passage insécable du titre (« « Hypnotic Lace » », dont
 * les espaces sont insécables) ; le titre se réduit juste assez pour que ce passage tienne sur une
 * ligne de la colonne, sans jamais dépasser sa taille habituelle (visite du 07/12).
 */
export function PageHeader({
  title,
  lead,
  eyebrow,
  crumbs,
  theme = "ivory",
  giant = false,
  align = "center",
  leadCentre = false,
  tient,
  lang,
  children,
}: {
  title: string;
  lead?: React.ReactNode;
  eyebrow?: string;
  crumbs: { name: string; path: string }[];
  theme?: "ink" | "ivory" | "paper" | "pearl";
  giant?: boolean;
  align?: "center" | "left";
  leadCentre?: boolean;
  tient?: number;
  /** langue du titre et du chapeau quand elle diffère de celle de la page (texte resté en français sous /en) */
  lang?: string;
  children?: React.ReactNode;
}) {
  return (
    <Section theme={theme} as="header" className="page-header">
      <div className={`container page-head page-head--${align}${tient ? " cadre-une-ligne" : ""}`}>
        <Breadcrumbs items={crumbs} />
        {eyebrow ? (
          <p className="eyebrow" lang={lang}>
            {eyebrow}
          </p>
        ) : null}
        <SplitTitle
          text={title}
          className={`page-head__title ${giant ? "t-giant" : "t-display"}${tient ? " t-tient" : ""}`}
          lang={lang}
          style={tient ? ({ "--lettres": tient } as React.CSSProperties) : undefined}
        />
        {lead ? (
          <p className={`t-lead page-head__lead${leadCentre ? " page-head__lead--centre" : ""}`} lang={lang}>
            {lead}
          </p>
        ) : null}
        {children}
      </div>
    </Section>
  );
}
