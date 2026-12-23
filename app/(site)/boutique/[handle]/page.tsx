import { notFound } from "next/navigation";
import Link from "@/components/ui/Link";
import { OuvrirAssistante } from "@/components/assistant/OuvrirAssistante";
import { getAllProducts, getCollection, getProduct, getProductsByHandles, getPublicProducts } from "@/lib/commerce";
import { piecesVoisines } from "@/lib/commerce/voisines";
import { texteMatiere } from "@/lib/commerce/statut-pieces";
import { pieceAuMasculin } from "@/lib/commerce/accord";
import { pageMetadata } from "@/lib/seo/metadata";
import { productSchema } from "@/lib/seo/schema";
import { getLocale } from "@/lib/i18n/server";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Section } from "@/components/ui/Section";
import { Price } from "@/components/ui/Price";
import { ProductGallery } from "@/components/commerce/ProductGallery";
import { ProductForm } from "@/components/commerce/ProductForm";
import { QuickAdd } from "@/components/commerce/QuickAdd";
import { ProductCard } from "@/components/commerce/ProductCard";
import { ViewTracker } from "@/components/commerce/ViewTracker";
import { DernieresPieces } from "@/components/commerce/DernieresPieces";
import { shop } from "@/content/settings";
import { getDoc } from "@/lib/edition/read";
import { delaiText, fill, type CatalogueTexts } from "@/lib/commerce/texts";
import { DropGate, type DropInfo } from "@/components/drops/DropGate";
import { dropOfProduct } from "@/lib/drops";
import { Reviews } from "@/components/reviews/Reviews";
import { Traceability } from "@/components/commerce/Traceability";
import { CreeePourVous } from "@/components/commerce/CreeePourVous";
import { ShareButton } from "@/components/commerce/ShareButton";
import { pieceEnApercu } from "@/lib/commerce/apercu";
import { ApercuBandeau } from "@/components/admin/ApercuBandeau";
import s from "./fiche.module.css";
import { CouleurProvider } from "@/components/commerce/Couleur";

/**
 * Fiche d'une pièce, dans le langage de la maquette PAGE PRODUIT : photos aux angles arrondis
 * (avec la mention « visuel provisoire » des images générées), pastille « Nouveau », nom dans la
 * police des textes (« Le body Aura »), prix « 70 € », « Réalisé à l'unité, rien que pour vous »
 * (23/12), la taille et le bouton, puis le bloc « Créée pour vous » (cahier du 23/11 : la pièce faite après la commande, son délai de confection, dit une
 * seule fois, et le lien vers les étapes) ; le reste (la pièce, les matières, la fabrication et le
 * certificat, la livraison) dans des rubriques fermées (retour de la créatrice du 01/11 : « trop de
 * texte, brouillon »). Aucune série, aucun stock.
 * Textes : documents « fiche-piece » (rubriques, liens) et « catalogue » (délai, sur demande).
 *
 * Livraison et retours : ce que disent les CGV officielles (livraison en France métropolitaine,
 * frais affichés avant la commande, retour sous 14 jours), sans promesse que la Maison n’a pas faite.
 */
type FicheTexts = typeof import("@/content/site/fr/fiche-piece.json");

export const revalidate = 300;

export async function generateStaticParams() {
  return (await getAllProducts()).map((p) => ({ handle: p.handle }));
}

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const p = await getProduct(handle);
  if (!p) {
    // aperçu d'un brouillon (créatrice connectée, mode Édition) : jamais indexé
    const apercu = await pieceEnApercu(handle);
    return apercu ? pageMetadata({ ...apercu.product.seo, path: `/boutique/${handle}`, noindex: true }) : {};
  }
  // pièce d'une collection pas encore dévoilée : pas d'indexation avant le dévoilement
  const drop = await dropOfProduct(p.handle);
  // un visuel provisoire n'est jamais envoyé aux réseaux, qui ne montrent pas la mention
  // « visuel provisoire » : l'image de partage par défaut le remplace (comme le Journal et les flux)
  const cover = p.images[0];
  return pageMetadata({ ...p.seo, path: `/boutique/${p.handle}`, image: cover && !cover.provisoire ? cover.src : undefined, noindex: Boolean(drop) });
}

export default async function ProductPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const enLigne = await getProduct(handle);
  // pièce en brouillon ou archivée : seulement en aperçu, pour la créatrice (lib/commerce/apercu.ts)
  const apercu = enLigne ? null : await pieceEnApercu(handle);
  const product = enLigne ?? apercu?.product;
  if (!product) notFound();
  const [collection, choisies, drop] = await Promise.all([getCollection(product.collection), getProductsByHandles(product.completeTheLook), dropOfProduct(product.handle)]);
  // les pièces choisies par la Maison pour compléter le look, à ajouter sur place ; à défaut, trois de
  // la même collection, en simples cartes (visite du 07/12 : la fiche se terminait sans rien pour
  // continuer)
  const look = choisies;
  const voisines = choisies.length ? [] : piecesVoisines(product, await getPublicProducts());
  const dropInfo: DropInfo | null = drop ? { slug: drop.slug, title: drop.title, earlyAccessAt: drop.earlyAccessAt, publicAt: drop.publicAt, privateSale: drop.privateSale } : null;
  // textes du document « catalogue » : affichés (marques du mode Édition) et sans marques (données structurées)
  const [t, tPlain, tf] = await Promise.all([getDoc<CatalogueTexts>("catalogue"), getDoc<CatalogueTexts>("catalogue", undefined, { plain: true }), getDoc<FicheTexts>("fiche-piece")]);
  const delai = delaiText(t, product.leadTime);
  // dans la fenêtre du guide des tailles, à côté des tailles : le guide complet et un mot à la
  // créatrice (anciennement dans « Coupe et taille », retirée le 10/11 ; plus de prise de rendez-vous
  // depuis le 14/12, à la demande de la créatrice)
  // un seul paragraphe d'aide (parcours UX du 23/11) ; l'assistante s'ouvre d'ici, puisque son bouton
  // s'efface sur la fiche pour ne rien recouvrir
  const aideTaille = (
    <p className="t-note">
      {tf.mesures.avant}
      <Link href="/guide-des-tailles" className="text-link">
        {tf.mesures.lien}
      </Link>
      {tf.mesures.apres} {tf.conseil.avant}
      <Link href="/contact" className="text-link">
        {tf.conseil.lien}
      </Link>
      {tf.conseil.apres}
      <OuvrirAssistante>{tf.conseil.assistante}</OuvrirAssistante>
      {tf.conseil.fin}
    </p>
  );
  const reference = product.variants[0]?.sku.replace(/-[A-Z]+$/, "");

  return (
    <>
      {apercu ? null : (
        <>
          <JsonLd data={productSchema(product, tPlain.delai, await getLocale())} />
          <ViewTracker handle={product.handle} title={product.title} price={product.price} collection={product.collection} />
        </>
      )}
      {/* couleur choisie : partagée par la galerie et le choix de la taille (20/12) */}
      <CouleurProvider couleurs={product.couleurs}>
        <Section theme="ivory" className="product">
          {apercu ? (
            <div className="container">
              <ApercuBandeau handle={product.handle} statut={apercu.statut} />
            </div>
          ) : null}
          <div className="container product__grid">
            <div className={`product__gallery ${s.galerie}`}>
              <ProductGallery product={product} />
            </div>

            <div className="product__info">
              <div className="product__colonne stack-m" data-zone-achat>
                <Breadcrumbs items={[{ name: tf.filAriane, path: "/boutique" }, { name: product.title, path: `/boutique/${product.handle}` }]} />
                <header className={s.tete}>
                  {collection || product.isNew ? (
                    <div className={s.surtitre}>
                      {collection ? (
                        <p className="eyebrow">
                          <Link href={`/collections/${collection.handle}`} className="link-plain">
                            {collection.title}
                          </Link>
                        </p>
                      ) : null}
                      {product.isNew ? <span className="badge">{t.nouveau}</span> : null}
                    </div>
                  ) : null}
                  <div className={s.identite}>
                    <h1 className={s.nom}>{product.title}</h1>
                    <Price amount={product.price} className="product__price" />
                    {/* la pièce faite à l'unité, dite avant l'achat (choix de la créatrice du 23/12) */}
                    <p className={`t-body t-left ${s.unite}`} data-unite>
                      {pieceAuMasculin(product.title) ? t.unite.masculin : t.unite.feminin}
                    </p>
                  </div>
                  <p className="t-lead">{product.tagline}</p>
                </header>

                {apercu ? (
                  // aperçu : les tailles se voient, rien ne s'ajoute au panier
                  <fieldset disabled className="apercu-commande">
                    <ProductForm product={product} aide={aideTaille} />
                  </fieldset>
                ) : (
                  <DropGate drop={dropInfo}>
                    <ProductForm product={product} stickyBar aide={aideTaille} />
                  </DropGate>
                )}

                {/* la pièce créée sur demande, juste sous le bouton (cahier du 23/11) : trois repères, le
                    délai de confection, dit une seule fois sur la fiche, et le lien vers les étapes */}
                <CreeePourVous t={tf.pourVous} delai={fill(t.surDemande.fiche, { delai })} lien={tf.surDemande.lien} />

                <div className="product__details">
                  <details className="disclosure">
                    <summary>{tf.sections.piece}</summary>
                    <div className="disclosure__body prose">
                      {product.description.map((d) => (
                        <p key={d}>{d}</p>
                      ))}
                      {product.details.length ? (
                        <ul>
                          {product.details.map((d) => (
                            <li key={d}>{d}</li>
                          ))}
                        </ul>
                      ) : null}
                      {/* « Coupe et taille » retirée (cahier du 10/11) : la coupe, le guide complet et le
                          rendez-vous de conseil passent dans la fenêtre du guide des tailles ; la taille
                          portée par la mannequin est sous le choix de la taille (ProductForm, 06/12) */}
                    </div>
                  </details>
                  <details className="disclosure">
                    <summary>{tf.sections.matieres}</summary>
                    <div className="disclosure__body prose">
                      {/* le titre « Composition » répond à celui de l'entretien (demande du 20/12) ; une
                          matière détaillée par la Maison dit aussi ce qui la compose */}
                      <h3>{tf.sections.composition}</h3>
                      {product.materials.length ? (
                        <ul className="liste-sans-puce">
                          {product.materials.map((m) => (
                            <li key={m.name}>{texteMatiere(m)}</li>
                          ))}
                        </ul>
                      ) : (
                        <p>{t.matieresACompleter}</p>
                      )}
                      {product.lining ? <p>{product.lining}</p> : null}
                      {/* l'entretien, renseigné par la Maison depuis l'Atelier ; rien tant qu'il est vide */}
                      {product.care.length ? (
                        <>
                          <h3>{tf.sections.entretien}</h3>
                          <ul className="liste-sans-puce">
                            {product.care.map((c) => (
                              <li key={c}>{c}</li>
                            ))}
                          </ul>
                        </>
                      ) : null}
                    </div>
                  </details>
                  {/* le lien vers les étapes de confection est dans le bloc « Créée pour vous » */}
                  <Traceability product={product} />
                  <details className="disclosure">
                    <summary>{tf.sections.livraison}</summary>
                    <div className="disclosure__body prose">
                      <p>
                        {fill(t.surDemande.livraison, { delai })} {tf.livraison}
                      </p>
                      <p>
                        {fill(tf.retours, { jours: shop.returnDays })} <Link href="/livraison-retours">{tf.conditions}</Link>.
                      </p>
                      <p>
                        {tf.garantie.phrase} <Link href="/garantie-legale">{tf.garantie.lien}</Link>.
                      </p>
                    </div>
                  </details>
                </div>
                <div className="product__foot">
                  <p className="t-label t-soft">
                    {tf.categories[product.category]}
                    {reference ? <> · {fill(tf.reference, { ref: reference })}</> : null}
                  </p>
                  <ShareButton title={`${product.title}, Awrea Paris`} text={product.tagline} path={`/boutique/${product.handle}`} />
                </div>
              </div>
            </div>
          </div>
        </Section>
      </CouleurProvider>

      <Section theme="ivory" className="section">
        <div className="container">
          <Reviews handle={product.handle} />
        </div>
      </Section>

      {look.length || voisines.length ? (
        <Section theme="pearl" className="section" labelledBy="look-title">
          <div className="container">
            <header className="section-head">
              <h2 id="look-title" className="t-h2">
                {t.completer.titre}
              </h2>
            </header>
            {look.length ? (
              <ul className="complete-look">
                {look.map((p) => (
                  <li key={p.handle}>
                    <QuickAdd product={p} />
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <ul className={s.voisines}>
                  {voisines.map((p) => (
                    <li key={p.handle}>
                      <ProductCard product={p} sizes="(min-width: 48rem) 30vw, 50vw" />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </Section>
      ) : null}

      <DernieresPieces titre={t.regardees.titre} sauf={[product, ...(look.length ? look : voisines)].map((p) => p.handle)} />
    </>
  );
}
