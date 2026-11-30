import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import { getDoc } from "@/lib/edition/read";
import { pageMetadata } from "@/lib/seo/metadata";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { Media } from "@/components/ui/Media";
import { ProvisionalNote } from "@/components/commerce/ProvisionalNote";
import ed from "@/components/home/editorial.module.css";
import styles from "./atelier.module.css";

/**
 * L'Atelier : le texte officiel TEASING MARQUE décliné en quatre chapitres (création sur demande,
 * artisans français, conditions de travail, environnement). Chaque chapitre cite la phrase
 * officielle de la créatrice (data-officiel), puis la prolonge dans sa voix, sans aucun fait
 * inventé : ni lieu, ni nombre d'artisans, ni chiffre. Textes : content/site/fr/atelier.json.
 */
type Atelier = typeof import("@/content/site/fr/atelier.json");
/** photo d’un chapitre (une photo provisoire porte « provisoire »), telle que l’éditeur la garde */
type Photo = Atelier["chapitres"][number]["image"] & { provisoire?: boolean };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDoc<Atelier>("atelier", { plain: true });
  // visuel provisoire jamais envoyé aux réseaux (mention « visuel provisoire » absente des aperçus)
  const image = t.chapitres[0]?.image as Photo | undefined;
  return pageMetadata({ title: t.seo.title, description: t.seo.description, path: "/atelier", image: image && !image.provisoire ? image.src : undefined });
}

export default async function AtelierPage() {
  const t = await getDoc<Atelier>("atelier");
  const [premier] = t.chapitres;
  return (
    <>
      <PageHeader giant title={t.titre} lead={t.chapeau} crumbs={[{ name: t.titre, path: "/atelier" }]} />

      {/* refonte du 29/11 : fini le zigzag de photos de mannequins ; l'atelier montré par ses
          photos en noir et blanc (mains, épingles, aiguille, dentelle), une photo à fond perdu puis
          les chapitres comme un article, les surtitres et les autres photos en marge */}
      <Section theme="ivory" className="section section--flush-top" aria-label={t.titre}>
        {premier ? (
          <figure className={styles.fondPerdu}>
            <Media image={premier.image} ratio="wide" priority sizes="100vw" />
            <ProvisionalNote image={premier.image as Photo} />
          </figure>
        ) : null}
        <ol className={`container ${styles.chapitres}`}>
          {t.chapitres.map((c, i) => (
            <li key={c.titre} className={styles.chapitre}>
              <div className={styles.marge}>
                <p className="eyebrow">{c.surtitre}</p>
                {i > 0 ? (
                  <figure className={styles.margePhoto}>
                    <Media image={c.image} ratio="auto" sizes="(min-width: 64rem) 20vw, 60vw" />
                    <ProvisionalNote image={c.image as Photo} />
                  </figure>
                ) : null}
              </div>
              <div className={styles.corps}>
                <div className={ed.tete}>
                  <h2 id={`atelier-chapitre-${i}`} className="t-h2">
                    {c.titre}
                  </h2>
                </div>
                <blockquote className={ed.citation} data-officiel>
                  <p className="t-lead">{c.citation.texte}</p>
                </blockquote>
                <p className="t-body">{c.texte}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section theme="ink" className="section--tall" labelledBy="atelier-fin">
        <div className="container-text">
          <div className={ed.tete}>
            <p className="eyebrow">{t.fin.surtitre}</p>
            <h2 id="atelier-fin" className="t-h2">
              {t.fin.titre}
            </h2>
            <p className="t-body">{t.fin.texte}</p>
          </div>
          <div className={ed.action}>
            <Link href={t.fin.cta.href} className="btn">
              {t.fin.cta.label}
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
