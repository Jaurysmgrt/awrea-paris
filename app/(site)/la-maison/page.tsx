import { Fragment, type CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import { getDoc } from "@/lib/edition/read";
import { pageMetadata } from "@/lib/seo/metadata";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Section } from "@/components/ui/Section";
import { Visuel } from "@/components/home/Visuel";
import ed from "@/components/home/editorial.module.css";
import styles from "./la-maison.module.css";

/**
 * À propos : le texte officiel de la créatrice, en entier et dans l'ordre, marqué data-officiel. Sa
 * devise ouvre la page (une phrase par ligne), son portrait à côté des premiers mots ; tailles de lecture
 * depuis le 22/12 (« la typo est trop grosse ») : la devise en titre de section, le reste en titres de bloc ;
 * la suite se lit en trois moments (la dentelle et le drapé, la dorure, les femmes), chacun avec ses
 * photos et sa première phrase en titre (22/12). Textes : content/site/<langue>/la-maison.json.
 */
type LaMaison = typeof import("@/content/site/fr/la-maison.json");

/** largeur des photos à l'écran : seule sur sa ligne, ou à deux */
const PLEINE = { sizes: "100vw" } as const;
const MOITIE = { sizes: "(min-width: 48rem) 48vw, 100vw" } as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDoc<LaMaison>("la-maison", { plain: true });
  return pageMetadata({ title: t.seo.title, description: t.seo.description, path: "/la-maison", image: t.portrait.src });
}

export default async function MaisonPage() {
  const t = await getDoc<LaMaison>("la-maison");
  return (
    <>
      {/* en-tête de page (mêmes classes que components/ui/PageHeader) : le titre est la devise officielle */}
      <Section theme="ivory" as="header" className="page-header">
        <div className="container page-head page-head--center cadre-une-ligne">
          <Breadcrumbs items={[{ name: t.titre, path: "/la-maison" }]} />
          <h1 className={`page-head__title t-h2 ${styles.devise}`} style={{ "--lettres": Math.max(...t.apropos.titre.map((x) => x.length)) } as CSSProperties} data-officiel>
            {t.apropos.titre.map((ligne, i) => (
              <Fragment key={ligne}>
                {i ? " " : null}
                <span className={styles.ligne}>{ligne}</span>
              </Fragment>
            ))}
          </h1>
        </div>
      </Section>

      <Section theme="ivory" className="section section--flush-top" aria-label={t.titre}>
        <div className={`container ${styles.ouverture}`}>
          <Visuel image={t.portrait} legende={t.legende} priority sizes="(min-width: 64rem) 45vw, 100vw" />
          <div className={styles.lecture}>
            {/* la prononciation du nom, en petite note avant le texte officiel (demande de la créatrice du 14/12) */}
            <p className="t-note">{t.prononciation}</p>
            <p className="t-h3" data-officiel>
              {t.apropos.ouverture}
            </p>
          </div>
        </div>
      </Section>

      <Section theme="ivory" className="section" aria-label={t.titre}>
        <ul className={`container ${styles.moments}`}>
          {t.apropos.moments.map((m, i) => (
            <li key={i}>
              <div className={`${styles.photos} ${m.images.length > 1 ? styles.deux : ""}`}>
                {m.images.map((im) => (
                  <Visuel key={im.src} image={im} ratio={m.images.length > 1 ? "tall" : i ? "wide" : "landscape"} {...(m.images.length > 1 ? MOITIE : PLEINE)} />
                ))}
              </div>
              <div className={styles.texte} data-officiel>
                <h2 className="t-h3">{m.phrase}</h2>
                {m.texte.map((p, k) => (
                  <p key={k} className="t-body">
                    {p}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section theme="ivory" className="section--tall" aria-label={t.suite.label}>
        <div className={`container ${ed.centre}`}>
          <p className="t-lead t-center" data-officiel>
            {t.apropos.fin}
          </p>
          <div className={ed.action}>
            <Link href={t.suite.href} className="btn">
              {t.suite.label}
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
