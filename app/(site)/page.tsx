import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import { getDoc, isEditing } from "@/lib/edition/read";
import { fill } from "@/lib/edition/fill";
import { getCurrentCollection, getProducts, getProductsByHandles } from "@/lib/commerce";
import { delaiText, type CatalogueTexts } from "@/lib/commerce/texts";
import { pageMetadata } from "@/lib/seo/metadata";
import { Section } from "@/components/ui/Section";
import { SplitTitle } from "@/components/ui/SplitTitle";
import { NewsletterForm } from "@/components/ui/NewsletterForm";
import { Repli } from "@/components/ui/Repli";
import { ProductCard, ProvisionalGridNote } from "@/components/commerce/ProductCard";
import { Visuel } from "@/components/home/Visuel";
import { SortieFilm } from "@/components/home/SortieFilm";
import { VideoLazy } from "@/components/ui/VideoLazy";
import { delaiDeFamille } from "@/components/home/delais";
import ed from "@/components/home/editorial.module.css";
import styles from "./accueil.module.css";

/**
 * Accueil : un film plein écran sous le logo et le menu, l'histoire de la Maison (texte officiel
 * TEASING MARQUE, à côté d'une pièce en grand : choix de la créatrice du 01/11, sans son portrait), la collection Hypnotic Lace (texte officiel TEXTE DE
 * COLLECTION), une sélection de pièces, la création sur demande et la lettre de la Maison. Un
 * message et un appel à l'action par section ; les textes officiels de la créatrice sont marqués
 * data-officiel (seule la typographie y est contrôlée).
 * Textes : content/site/fr/accueil.json (éditeur visuel « Édition »).
 */
type Accueil = typeof import("@/content/site/fr/accueil.json");
type Site = typeof import("@/content/site/fr/site.json");

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDoc<Accueil>("accueil", { plain: true });
  // la pièce de l'histoire de la Maison ; un visuel provisoire n'est jamais envoyé aux réseaux
  const image = t.maison.image as { src: string; provisoire?: boolean };
  return pageMetadata({ title: t.seo.title, description: t.seo.description, path: "/", image: image.provisoire ? undefined : image.src });
}

export default async function HomePage() {
  const [t, catalogue, collection, pieces, site, editing] = await Promise.all([getDoc<Accueil>("accueil"), getDoc<CatalogueTexts>("catalogue"), getCurrentCollection(), getProducts(), getDoc<Site>("site"), isEditing()]);
  // la sélection choisie dans l'éditeur ; à défaut, les premières pièces de la collection en cours
  const choisies = (await getProductsByHandles(t.selection.pieces)).filter((p) => p.variants.length > 0);
  const selection = choisies.length ? choisies : pieces.filter((p) => !collection || p.collection === collection.handle).slice(0, 3);
  const delais = { hauts: delaiText(catalogue, delaiDeFamille(pieces, "hauts")), robes: delaiText(catalogue, delaiDeFamille(pieces, "robes")) };
  const { ouverture, maison, collection: col, surDemande, lettre } = t;

  return (
    <>
      {/* ------------------------------------------------ OUVERTURE : un film plein écran dès le haut de
          la page, le logo et le menu posés dessus en blanc, rien d'écrit (réponses de la créatrice du
          01/11 : « vidéo plein écran », « en blanc », « rien », inspiration Dior) */}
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

      {/* ------------------------------------------------ L'HISTOIRE DE LA MAISON (TEASING MARQUE,
          officiel) : le titre, le chapeau, puis une pièce en grand à côté du texte de la Maison */}
      <Section theme="ivory" className="section--tall" labelledBy="accueil-titre">
        <div className="container">
          <header className={`${ed.tete} ${ed.centre}`} data-officiel>
            <SplitTitle id="accueil-titre" text={maison.texte.titre} className={`t-display ${styles.titre}`} />
            <p className="t-lead t-center">
              {maison.texte.accroche}
            </p>
          </header>
          {/* la pièce en grand et, à côté, le texte de la Maison, sa chute et le bouton en une seule
              colonne qui accompagne la photo au défilement sur ordinateur (07/12 : le texte seul au
              bas d'une colonne vide « fait vide ») */}
          <div className={`${ed.split} ${styles.grande} ${ed.apresTete}`}>
            <Visuel image={maison.image} sizes="(min-width: 64rem) 55vw, (min-width: 48rem) 31rem, 100vw" />
            {/* le texte de la Maison par ses deux premières phrases entières, « Lire la suite » le
                déplie (06/12 ; 07/12 : plus de texte coupé par « … ») */}
            <div className={`${ed.texte} ${styles.maisonTexte}`}>
              <Repli texte={maison.texte.paragraphe} phrases={2} actif={!editing} plus={site.repli.plus} moins={site.repli.moins} officiel />
              <div className={`${ed.chute} ${styles.maisonChute}`} data-officiel>
                {maison.texte.chute.map((ligne) => (
                  <p key={ligne} className="t-lead">
                    {ligne}
                  </p>
                ))}
              </div>
              <div className={`${ed.action} ${styles.maisonAction}`}>
                <Link href={maison.cta.href} className="btn">
                  {maison.cta.label}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------ LA COLLECTION (TEXTE DE COLLECTION, officiel) */}
      <Section theme="ink" className="section--tall" labelledBy="accueil-collection">
        <div className={`container ${ed.split} ${ed.flip}`}>
          <Visuel image={col.image} sizes="(min-width: 64rem) 45vw, (min-width: 48rem) 31rem, 100vw" />
          <div className={ed.texte}>
            <div className={ed.tete}>
              <div className={`${ed.tete} cadre-une-ligne`} data-officiel>
                <h2 id="accueil-collection" className="t-display t-une-ligne" style={{ "--lettres": col.texte.titre.length } as CSSProperties}>
                  {col.texte.titre}
                </h2>
                <p className="t-lead t-left">
                  {col.texte.accroche}
                </p>
              </div>
            </div>
            <div className={ed.texte} data-officiel>
              {col.texte.paragraphes.map((p) => (
                <p key={p} className="t-body">
                  {p}
                </p>
              ))}
            </div>
            <div className={ed.action}>
              <Link href={col.cta.href} className="btn">
                {col.cta.label}
              </Link>
            </div>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------ SÉLECTION DE PIÈCES */}
      {selection.length ? (
        <Section theme="ivory" className="section--tall" labelledBy="accueil-pieces">
          <div className="container">
            <header className={`${ed.tete} ${ed.centre}`}>
              <h2 id="accueil-pieces" className="t-h2">
                {t.selection.titre}
              </h2>
            </header>
            <ul className={`${styles.pieces} ${ed.apresTete}`}>
              {selection.map((p, i) => (
                <li key={p.handle}>
                  <ProductCard product={p} sizes="(min-width: 64rem) 30vw, (min-width: 30rem) 45vw, 100vw" />
                </li>
              ))}
            </ul>
            <ProvisionalGridNote products={selection} />
            <div className={`${ed.action} ${ed.centre}`}>
              <Link href={t.selection.cta.href} className="btn">
                {t.selection.cta.label}
              </Link>
            </div>
          </div>
        </Section>
      ) : null}

      {/* ------------------------------------------------ CRÉATION SUR DEMANDE */}
      <Section theme="pearl" className="section--tall" labelledBy="accueil-sur-demande">
        <div className={`container ${ed.split}`}>
          <Visuel image={surDemande.image} ratio="look" sizes="(min-width: 64rem) 45vw, (min-width: 48rem) 31rem, 100vw" />
          <div className={ed.texte}>
            <div className={ed.tete}>
              <h2 id="accueil-sur-demande" className="t-h2">
                {surDemande.titre}
              </h2>
            </div>
            <p className="t-body">
              {fill(surDemande.texte, delais)}
            </p>
            <div className={ed.action}>
              <Link href={surDemande.cta.href} className="btn">
                {surDemande.cta.label}
              </Link>
            </div>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------ LA LETTRE DE LA MAISON */}
      <Section theme="paper" className="section--tall" labelledBy="accueil-lettre">
        <div className={`container ${ed.centre}`}>
          <div className={ed.tete}>
            <h2 id="accueil-lettre" className="t-h2">
              {lettre.titre}
            </h2>
            <p className="t-body t-center">
              {lettre.texte}
            </p>
          </div>
          <div className={ed.formulaire}>
            <NewsletterForm source="home" compact />
          </div>
        </div>
      </Section>
      <SortieFilm />
    </>
  );
}
