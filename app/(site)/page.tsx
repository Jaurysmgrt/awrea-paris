import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import { getDoc } from "@/lib/edition/read";
import { fill } from "@/lib/edition/fill";
import { getCurrentCollection, getProducts, getProductsByHandles } from "@/lib/commerce";
import { delaiText, type CatalogueTexts } from "@/lib/commerce/texts";
import { formatPrice } from "@/lib/format";
import { getLocale } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo/metadata";
import { Section } from "@/components/ui/Section";
import { SplitTitle } from "@/components/ui/SplitTitle";
import { Media } from "@/components/ui/Media";
import { NewsletterForm } from "@/components/ui/NewsletterForm";
import { ProvisionalNote } from "@/components/commerce/ProvisionalNote";
import { SortieFilm } from "@/components/home/SortieFilm";
import { VideoLazy } from "@/components/ui/VideoLazy";
import { delaiDeFamille } from "@/components/home/delais";
import styles from "./accueil.module.css";

/**
 * Accueil, nouvelle composition du 29/11 (revue de design) : cinq sections, puis le pied de page,
 * au fer à gauche sur une seule colonne d'alignement, en alternance noir et blanc, un seul appel
 * par section, des photos de tailles différentes aux angles droits.
 * 1. le film d'ouverture, le logo et le menu posés dessus en blanc, rien d'écrit (01/11) ;
 * 2. La Maison (blanc) : le titre géant, la pièce en grand, le texte officiel du TEASING MARQUE
 *    décalé à côté, la chute en Fraunces italique, un lien souligné vers La Maison ;
 * 3. « Hypnotic Lace » (noir) : le texte officiel de la collection, collant, et trois pièces en
 *    page de magazine, une ligne chacune (nom et prix) ; une pilule vers la collection ;
 * 4. L'atelier (blanc) : trois photos de l'atelier en noir et blanc, « Créée pour vous », les
 *    délais lus dans le catalogue, un lien vers les étapes ;
 * 5. la lettre de la Maison (noir), en deux colonnes.
 * Textes officiels marqués data-officiel (seule la typographie y est contrôlée). Textes et photos :
 * content/site/fr/accueil.json (éditeur visuel « Édition »).
 */
type Accueil = typeof import("@/content/site/fr/accueil.json");

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDoc<Accueil>("accueil", { plain: true });
  // la pièce de l'histoire de la Maison ; un visuel provisoire n'est jamais envoyé aux réseaux
  const image = t.maison.image as { src: string; provisoire?: boolean };
  return pageMetadata({ title: t.seo.title, description: t.seo.description, path: "/", image: image.provisoire ? undefined : image.src });
}

export default async function HomePage() {
  const [t, catalogue, collection, pieces, locale] = await Promise.all([getDoc<Accueil>("accueil"), getDoc<CatalogueTexts>("catalogue"), getCurrentCollection(), getProducts(), getLocale()]);
  // les pièces choisies dans l'éditeur ; à défaut, les premières pièces de la collection en cours
  const choisies = (await getProductsByHandles(t.collection.pieces)).filter((p) => p.variants.length > 0);
  const selection = (choisies.length ? choisies : pieces.filter((p) => !collection || p.collection === collection.handle)).slice(0, 3);
  const delais = { hauts: delaiText(catalogue, delaiDeFamille(pieces, "hauts")), robes: delaiText(catalogue, delaiDeFamille(pieces, "robes")) };
  const { ouverture, maison, collection: col, atelier, lettre } = t;
  const photosAtelier = atelier.images as { src: string; alt: string; width: number; height: number; provisoire?: boolean }[];

  return (
    <>
      {/* ------------------------------------------------ 1. OUVERTURE : un film plein écran dès le haut
          de la page, le logo et le menu posés dessus en blanc, rien d'écrit (réponses de la créatrice
          du 01/11 : « vidéo plein écran », « en blanc », « rien », inspiration Dior) */}
      <Section theme="ivory">
        <div className={styles.film} data-film>
          <VideoLazy
            src={ouverture.video.src}
            poster={ouverture.video.poster}
            mobileSrc={ouverture.videoMobile.src}
            mobilePoster={ouverture.videoMobile.poster}
            label={ouverture.videoLabel}
            priority
            className={styles.video}
          />
        </div>
      </Section>

      {/* ------------------------------------------------ 2. LA MAISON (TEASING MARQUE, officiel) : une
          page de magazine, asymétrique ; le texte commence plus bas que la photo */}
      <Section theme="ivory" className={`section--tall ${styles.maison}`} labelledBy="accueil-titre">
        <div className={`container ${styles.maisonGrille}`} data-officiel>
          <header className={styles.maisonTitre}>
            <SplitTitle id="accueil-titre" text={maison.texte.titre} className="t-giant" />
          </header>
          <figure className={styles.maisonPhoto}>
            <Media image={maison.image} ratio="portrait" sizes="(min-width: 64rem) 45vw, 100vw" />
            <ProvisionalNote image={maison.image} />
          </figure>
          <div className={styles.maisonTexte}>
            <p className="t-lead t-left">{maison.texte.accroche}</p>
            {maison.texte.paragraphes.map((p) => (
              <p key={p} className="t-body">
                {p}
              </p>
            ))}
          </div>
          <div className={styles.maisonChute}>
            {maison.texte.chute.map((ligne) => (
              <p key={ligne} className={styles.citation}>
                {ligne}
              </p>
            ))}
            <p className={styles.lien}>
              <Link href={maison.cta.href} className="btn btn--link">
                {maison.cta.label}
              </Link>
            </p>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------ 3. HYPNOTIC LACE (TEXTE DE COLLECTION,
          officiel) : un seul message, un seul appel ; le texte reste à l'écran pendant que les
          pièces défilent à côté */}
      <Section theme="ink" className={`section--tall ${styles.collection}`} labelledBy="accueil-collection">
        <div className={`container ${styles.collectionGrille}`}>
          <div className={styles.collectionTexte}>
            <div className={styles.collectionTete} data-officiel>
              <p className="t-label">{col.surtitre}</p>
              <h2 id="accueil-collection" className="t-display">
                {col.texte.titre}
              </h2>
              <p className="t-lead t-left">{col.texte.accroche}</p>
            </div>
            <div className={styles.collectionParas} data-officiel>
              {col.texte.paragraphes.map((p) => (
                <p key={p} className="t-body">
                  {p}
                </p>
              ))}
            </div>
            <p className={styles.collectionAction}>
              <Link href={col.cta.href} className="btn">
                {col.cta.label}
              </Link>
            </p>
          </div>
          {selection.length ? (
            <ul className={styles.pieces}>
              {selection.map((p, i) => (
                <li key={p.handle} className={styles.piece}>
                  <Link href={`/boutique/${p.handle}`} className={styles.pieceLien}>
                    {i === 0 ? <Media image={p.images[0]} ratio="look" sizes="(min-width: 64rem) 45vw, 100vw" /> : <Media image={p.images[0]} ratio="portrait" sizes="(min-width: 64rem) 22vw, 50vw" />}
                    <span className={styles.pieceLigne}>{fill(col.legende, { piece: p.title, prix: formatPrice(p.price, locale) })}</span>
                  </Link>
                </li>
              ))}
              <li className={styles.piecesNote}>
                <ProvisionalNote groupe={selection.map((p) => p.images[0])} />
              </li>
            </ul>
          ) : null}
        </div>
      </Section>

      {/* ------------------------------------------------ 4. L'ATELIER : on montre au lieu de dire ;
          trois photos de l'atelier en noir et blanc, la pièce créée pour vous, les délais du
          catalogue */}
      <Section theme="ivory" className={`section--tall ${styles.atelier}`} labelledBy="accueil-atelier">
        <div className={`container ${styles.atelierGrille}`}>
          <ul className={styles.atelierPhotos}>
            {photosAtelier.map((im, i) => (
              <li key={im.src} className={styles.atelierPhoto}>
                {i === 1 ? <Media image={im} ratio="landscape" sizes="(min-width: 64rem) 30vw, 100vw" /> : <Media image={im} ratio={i === 0 ? "look" : "portrait"} sizes="(min-width: 64rem) 30vw, 50vw" />}
              </li>
            ))}
          </ul>
          <ProvisionalNote groupe={photosAtelier} />
          <div className={styles.atelierTexte}>
            <p className="t-label">{atelier.surtitre}</p>
            <h2 id="accueil-atelier" className="t-h2">
              {atelier.titre}
            </h2>
            <p className="t-lead t-left">{atelier.texte}</p>
            <p className="t-body t-left">{fill(atelier.delais, delais)}</p>
          </div>
          <p className={styles.atelierLien}>
            <Link href={atelier.cta.href} className="btn btn--link">
              {atelier.cta.label}
            </Link>
          </p>
        </div>
      </Section>

      {/* ------------------------------------------------ 5. LA LETTRE DE LA MAISON (maquette
          NEWSLETTER), en deux colonnes : le titre à gauche, le formulaire à droite */}
      <Section theme="ink" className={`section ${styles.lettre}`} labelledBy="accueil-lettre">
        <div className={`container ${styles.lettreGrille}`}>
          <div className={styles.lettreTexte}>
            <p className="t-label">{lettre.surtitre}</p>
            <h2 id="accueil-lettre" className="t-h2">
              {lettre.titre}
            </h2>
            <p className="t-body t-left">{lettre.texte}</p>
          </div>
          <div className={styles.lettreFormulaire}>
            <NewsletterForm source="home" />
          </div>
        </div>
      </Section>
      <SortieFilm />
    </>
  );
}
