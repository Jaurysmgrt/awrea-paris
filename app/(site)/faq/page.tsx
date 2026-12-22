import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "@/components/ui/Link";
import { getDoc } from "@/lib/edition/read";
import { getAllProducts } from "@/lib/commerce";
import { faqGroups, faqVars, type FaqDoc } from "@/content/fr/faq";
import { getLocale } from "@/lib/i18n/server";
import type { CatalogueTexts } from "@/lib/commerce/texts";
import { pageMetadata } from "@/lib/seo/metadata";
import { faqSchema } from "@/lib/seo/schema";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { Visuel } from "@/components/home/Visuel";
import ed from "@/components/home/editorial.module.css";
import { ThemesFaq } from "./ThemesFaq";

/**
 * Questions fréquentes : document de contenu « faq » (content/site/fr/faq.json), modifiable dans
 * l'éditeur Édition. Les délais de fabrication viennent du catalogue ({hauts}, {robes}), la livraison
 * offerte des réglages ({seuil}) ; les réponses suivent les conditions générales de vente officielles.
 * Refaite le 22/12 à la demande de la créatrice, avec un lien dans « Service client » en bas du site :
 * un thème à la fois (ThemesFaq), les réponses en volets, puis une photo et l'invitation à écrire.
 */
/** la photo du bas de page : à côté du texte sur grand écran, sur toute la largeur en dessous */
const PHOTO = { sizes: "(min-width: 64rem) 45vw, 100vw" } as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDoc<FaqDoc>("faq", { plain: true });
  return pageMetadata({ title: t.seo.title, description: t.seo.description, path: "/faq" });
}

/**
 * Réponse avec ses liens [libellé](/adresse) vers les pages du site, et ses repères
 * « [À COMPLÉTER : …] » bien visibles (information que la Maison n'a pas encore donnée).
 */
function Answer({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\(\/[^)\s]*\)|\[\s*À COMPLÉTER[^\]]*\])/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[([^\]]+)\]\((\/[^)\s]*)\)$/);
        if (m) {
          return (
            <Link key={i} href={m[2]} className="text-link">
              {m[1]}
            </Link>
          );
        }
        return /^\[\s*À COMPLÉTER/.test(part) ? (
          <mark key={i} className="todo">
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        );
      })}
    </>
  );
}

export default async function FaqPage() {
  const [t, plain, products, catalogue, locale] = await Promise.all([getDoc<FaqDoc>("faq"), getDoc<FaqDoc>("faq", { plain: true }), getAllProducts().catch(() => []), getDoc<CatalogueTexts>("catalogue", { plain: true }), getLocale()]);
  // délais et prix écrits comme dans la langue de la page (« 2 à 3 semaines », « 2 to 3 weeks »)
  const vars = faqVars(products, { delai: catalogue.delai, locale });
  const groups = faqGroups(t, vars, { links: true });
  // données structurées : texte brut, sans lien ni repère « à compléter »
  const schemaItems = faqGroups(plain, vars, { withoutToComplete: true }).flatMap((g) => g.items);
  return (
    <>
      <JsonLd data={faqSchema(schemaItems)} />
      <PageHeader title={t.titre} lead={t.chapeau} crumbs={[{ name: plain.titre, path: "/faq" }]} />
      <Section theme="ivory" className="section section--flush-top" aria-label={t.titre}>
        <div className="container">
          <ThemesFaq
            label={plain.themes}
            themes={groups.map((g) => ({
              id: g.id,
              titre: g.title,
              contenu: g.items.map((it) => (
                <details key={it.id} id={`${g.id}-${it.id}`} className="disclosure disclosure--question">
                  <summary>{it.q}</summary>
                  <div className="disclosure__body">
                    <p className="t-body">
                      <Answer text={it.a} />
                    </p>
                  </div>
                </details>
              )),
            }))}
          />
        </div>
      </Section>

      <Section theme="ivory" className="section" labelledBy="faq-ecrire">
        <div className={`container ${ed.split}`}>
          <Visuel image={t.fin.image} ratio="landscape" {...PHOTO} />
          <div className={ed.texte}>
            <h2 id="faq-ecrire" className="t-h2">
              {t.fin.titre}
            </h2>
            <p className="t-lead">{t.fin.texte}</p>
            <p className={ed.action}>
              <Link href={t.fin.cta.href} className="btn">
                {t.fin.cta.label}
              </Link>
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}
