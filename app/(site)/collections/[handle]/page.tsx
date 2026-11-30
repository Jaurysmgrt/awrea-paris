import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCollection, getCollections, getProductsByHandles } from "@/lib/commerce";
import { findDoc, getDoc, isEditing } from "@/lib/edition/read";
import { slugOf } from "@/lib/edition/documents";
import { fill } from "@/lib/edition/fill";
import { pageMetadata } from "@/lib/seo/metadata";
import { getLocale } from "@/lib/i18n/server";
import { localizePath } from "@/lib/i18n/routing";
import { collectionSchema } from "@/lib/seo/schema";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { Media } from "@/components/ui/Media";
import { ProvisionalNote } from "@/components/commerce/ProvisionalNote";
import { ModelePage, type ModeleContent } from "@/components/edition/ModelePage";
import { PieceListing } from "@/components/commerce/PieceListing";
import { FILTER_KEYS, hasFilterParams, type SearchParams } from "@/components/commerce/piece-filters";
import s from "./collection.module.css";

/**
 * Page d'une collection, d'après la maquette PAGE PRODUIT : grand titre centré « Collection
 * « Hypnotic Lace » » en Fraunces italique, le texte officiel de la collection (TEXTE DE
 * COLLECTION, mot pour mot, marqué data-officiel), puis la colonne « Filtrer par » et les cartes.
 * Textes : document « collections » ; filtres : document « boutique ».
 *
 * Une collection créée dans l'éditeur (modèle « Collection ») sans collection du catalogue
 * s'affiche comme les autres pages de modèle.
 */
type CollectionsTexts = typeof import("@/content/site/fr/collections.json");

export const revalidate = 300;

const modeleDoc = (handle: string) => `collection-${slugOf(handle)}`;

export async function generateStaticParams() {
  return (await getCollections("fr")).map((c) => ({ handle: c.handle }));
}

export async function generateMetadata({ params, searchParams }: { params: Promise<{ handle: string }>; searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const [{ handle }, sp] = await Promise.all([params, searchParams]);
  const c = await getCollection(handle);
  if (!c) {
    const page = await findDoc<ModeleContent>(modeleDoc(handle), { plain: true });
    return page ? pageMetadata({ title: page.seo.title, description: page.seo.description, path: `/collections/${slugOf(handle)}` }) : {};
  }
  // les vues filtrées ne sont pas indexées : la page canonique reste celle de la collection
  // visuel provisoire jamais envoyé aux réseaux (mention « visuel provisoire » absente des aperçus)
  return pageMetadata({ ...c.seo, path: `/collections/${c.handle}`, image: c.cover.provisoire ? undefined : c.cover.src, noindex: hasFilterParams(sp) });
}

export default async function CollectionPage({ params, searchParams }: { params: Promise<{ handle: string }>; searchParams: Promise<SearchParams> }) {
  const [{ handle }, sp] = await Promise.all([params, searchParams]);
  const c = await getCollection(handle);
  if (!c) {
    const doc = modeleDoc(handle);
    const [content, editing] = await Promise.all([findDoc<ModeleContent>(doc), isEditing()]);
    if (!content) notFound();
    return <ModelePage doc={doc} content={content} editing={editing} crumbs={[{ name: content.titre, path: `/collections/${slugOf(handle)}` }]} />;
  }

  // filtre Collection envoyé sans JavaScript : une autre collection, ou toutes les pièces
  const asked = sp.collection === undefined ? null : [sp.collection].flat()[0] ?? "";
  if (asked !== null && asked !== c.handle) {
    const others = await getCollections();
    const rest = new URLSearchParams();
    for (const k of FILTER_KEYS) {
      const v = [sp[k]].flat()[0];
      if (k !== "collection" && v) rest.set(k, v);
    }
    const path = others.some((o) => o.handle === asked) ? `/collections/${asked}` : asked === "" ? "/boutique" : `/collections/${c.handle}`;
    redirect(localizePath(rest.size ? `${path}?${rest}` : path, await getLocale()));
  }

  const [t, products, collections] = await Promise.all([getDoc<CollectionsTexts>("collections"), getProductsByHandles(c.products), getCollections()]);
  const pieces = products.filter((p) => p.variants.length > 0);
  const official = c.officiel ? "" : undefined;
  const intro = [c.lead, ...c.intention].filter((x) => x.trim());

  return (
    <>
      {/* la collection se distingue de la boutique (29/11) : elle s'ouvre sur une section noire, le
          titre centré de la maquette PAGE PRODUIT, le texte officiel au fer à gauche à côté d'une
          grande photo droite ; la grille des pièces suit, sur blanc */}
      <PageHeader
        theme="ink"
        align="center"
        title={fill(t.collection.titre, { collection: c.title })}
        crumbs={[
          { name: t.titre, path: "/collections" },
          { name: c.title, path: `/collections/${c.handle}` },
        ]}
      >
        {intro.length || c.cover ? (
          <div className={s.ouverture}>
            {intro.length ? (
              <div className={s.texte} data-officiel={official}>
                {c.lead.trim() ? <p className="t-lead t-left">{c.lead}</p> : null}
                {c.intention.map((p) => (
                  <p key={p} className="t-body">
                    {p}
                  </p>
                ))}
              </div>
            ) : null}
            {c.cover ? (
              <figure className={s.photo}>
                <Media image={c.cover} ratio="portrait" priority sizes="(min-width: 64rem) 40vw, 100vw" />
                <ProvisionalNote image={c.cover} />
              </figure>
            ) : null}
          </div>
        ) : null}
      </PageHeader>
      <JsonLd
        data={collectionSchema({
          title: c.title,
          description: c.seo.description,
          path: `/collections/${c.handle}`,
          items: pieces.map((p) => ({ name: p.title, path: `/boutique/${p.handle}` })),
        }, await getLocale())}
      />

      <Section theme="ivory" className="section" aria-label={t.collection.piecesTitre}>
        <div className="container">
          <PieceListing products={pieces} collections={collections} searchParams={sp} action={`/collections/${c.handle}`} current={c.handle} heading={t.collection.piecesTitre} />
        </div>
      </Section>

      {c.moodboard.length ? (
        <Section theme="ink" className="section--tall" labelledBy="moodboard-title">
          <div className="container">
            <header className="section-head">
              <p className="eyebrow">{t.collection.moodboard.surtitre}</p>
              <h2 id="moodboard-title" className="t-h2">
                {t.collection.moodboard.titre}
              </h2>
            </header>
            <ul className="moodboard">
              {c.moodboard.map((m, i) => (
                <li key={`${m.image.src}-${i}`} className={`moodboard__item moodboard__item--${m.span ?? "tall"}`}>
                  <figure>
                    <Media image={m.image} ratio="auto" sizes="(min-width: 64rem) 40vw, 100vw" className="moodboard__media media--card" />
                    {m.caption ? <figcaption className="t-note media__caption">{m.caption}</figcaption> : null}
                  </figure>
                </li>
              ))}
            </ul>
            {/* une seule mention pour toute la planche (29/11) */}
            <ProvisionalNote groupe={c.moodboard.map((m) => m.image)} />
          </div>
        </Section>
      ) : null}
    </>
  );
}
