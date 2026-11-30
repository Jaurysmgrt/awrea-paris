import { Breadcrumbs } from "./Breadcrumbs";
import { Section } from "./Section";
import { SplitTitle } from "./SplitTitle";

/**
 * En-tête de page commun : fil d'Ariane, surtitre, H1 unique écrit au chargement, chapeau.
 * Langage des maquettes (« Contact », « Mentions légales », « Collection Hypnotic Lace ») : un
 * très grand titre en Fraunces italique, centré par défaut ; le chapeau garde son alignement à gauche
 * et sa mesure, sa colonne est centrée sous le titre.
 * « giant » : pages éditoriales, où le titre devient une affiche (encore plus grand).
 * Refonte du 29/11 : les têtes de page sont au fer à gauche (« align="left" », par défaut) ; seule
 * la collection garde le titre centré de la maquette PAGE PRODUIT (« align="center" »). Les pages
 * de premier niveau (Boutique, Savoir-faire, Contact, Journal) n'affichent plus leur fil d'Ariane
 * (« fil={false} ») : la page ne commence plus par cinq couches centrées.
 * « leadCentre » (avec un titre centré) : le chapeau se centre lui aussi, sur l'axe du titre, dans
 * une colonne d'environ 650 px.
 */
export function PageHeader({
  title,
  lead,
  eyebrow,
  crumbs,
  theme = "ivory",
  giant = false,
  align = "left",
  leadCentre = false,
  fil = true,
  lang,
  children,
}: {
  title: string;
  lead?: React.ReactNode;
  eyebrow?: string;
  crumbs: { name: string; path: string }[];
  theme?: "ink" | "ivory";
  giant?: boolean;
  align?: "center" | "left";
  leadCentre?: boolean;
  /** fil d'Ariane visible (les pages de premier niveau n'en ont pas) */
  fil?: boolean;
  /** langue du titre et du chapeau quand elle diffère de celle de la page (texte resté en français sous /en) */
  lang?: string;
  children?: React.ReactNode;
}) {
  return (
    <Section theme={theme} as="header" className="page-header">
      <div className={`container page-head page-head--${align}`}>
        <Breadcrumbs items={crumbs} visible={fil} />
        {eyebrow ? (
          <p className="eyebrow" lang={lang}>
            {eyebrow}
          </p>
        ) : null}
        <SplitTitle text={title} className={`page-head__title ${giant ? "t-giant" : "t-display"}`} lang={lang} />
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
