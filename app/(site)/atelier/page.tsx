import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import { getDoc } from "@/lib/edition/read";
import { pageMetadata } from "@/lib/seo/metadata";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { Visuel } from "@/components/home/Visuel";
import ed from "@/components/home/editorial.module.css";
import styles from "./atelier.module.css";

/**
 * Le détail du savoir-faire (22/12, avis demandé par la créatrice) : les trois gestes de la collection,
 * dentelle, drapé et dorure, chacun avec ses photos de près et un texte court qui ne dit que ce que
 * montrent les pièces ; puis les artisans et la vision de la Maison, avec les phrases officielles du
 * TEASING MARQUE (data-officiel), et le renvoi vers les étapes. Les cinq parties se lisent pareil depuis
 * que la créatrice a fait placer les bobines et les rouleaux (22/12) : les photos, le titre, le texte
 * au centre, deux photos et une grande photo en alternance. Remplace les quatre chapitres du
 * 21/12, qui répétaient la même idée avec la même mise en page. Aucun fait inventé : ni lieu, ni
 * nombre d'artisans, ni technique. Textes : content/site/<langue>/atelier.json.
 */
type Atelier = typeof import("@/content/site/fr/atelier.json");

/** largeur des photos à l'écran : seule sur sa ligne, ou à deux */
const PLEINE = { sizes: "100vw" } as const;
const MOITIE = { sizes: "(min-width: 64rem) 55vw, 100vw" } as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDoc<Atelier>("atelier", { plain: true });
  // visuel provisoire jamais envoyé aux réseaux (mention « visuel provisoire » absente des aperçus)
  const image = t.mains.image as { src: string; provisoire?: boolean };
  return pageMetadata({ title: t.seo.title, description: t.seo.description, path: "/atelier", image: image && !image.provisoire ? image.src : undefined });
}

export default async function AtelierPage() {
  const t = await getDoc<Atelier>("atelier");
  return (
    <>
      <PageHeader title={t.titre} lead={t.chapeau} crumbs={[{ name: t.titre, path: "/atelier" }]} />

      <Section theme="ivory" className="section section--flush-top" aria-label={t.titre}>
        <ul className={`container ${styles.gestes}`}>
          {t.gestes.map((g, i) => (
            <li key={i}>
              <div className={`${styles.photos} ${g.images.length < 2 ? "" : i ? styles.pair : styles.duo}`}>
                {g.images.map((im, k) => (
                  <Visuel key={im.src} image={im} ratio={g.images.length < 2 ? "wide" : "tall"} priority={!i && !k} {...(g.images.length < 2 ? PLEINE : MOITIE)} />
                ))}
              </div>
              <div className={`${styles.legende} ${ed.centre}`}>
                <h2 className="t-h2">{g.titre}</h2>
                <p className="t-lead t-center">{g.texte}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section theme="ivory" className="section" labelledBy="savoir-faire-mains">
        <div className="container">
          <div className={`${styles.photos} ${styles.duo}`}>
            <Visuel image={t.mains.image} ratio="landscape" {...MOITIE} />
            <Visuel image={t.mains.matiere} ratio="landscape" {...MOITIE} />
          </div>
          <div className={`${styles.legende} ${ed.centre}`}>
            <h2 id="savoir-faire-mains" className="t-h2">
              {t.mains.titre}
            </h2>
            <div className={styles.citations}>
              {t.mains.citations.map((c, i) => (
                <blockquote key={i} data-officiel>
                  <p className="t-lead t-center">{c.texte}</p>
                </blockquote>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section theme="ivory" className="section--tall" labelledBy="savoir-faire-vision">
        <div className="container">
          <Visuel image={t.vision.image} ratio="wide" {...PLEINE} />
          <div className={`${styles.legende} ${ed.centre}`}>
            <h2 id="savoir-faire-vision" className="t-h2">
              {t.vision.titre}
            </h2>
            <blockquote data-officiel>
              <p className="t-lead t-center">{t.vision.citation.texte}</p>
            </blockquote>
          </div>
          <div className={`${ed.centre} ${ed.action}`}>
            <Link href={t.vision.cta.href} className="btn">
              {t.vision.cta.label}
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
