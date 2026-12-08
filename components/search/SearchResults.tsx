"use client";
/**
 * Résultats de recherche regroupés (Pièces, Collections, Journal, La maison) : partagés par la
 * recherche plein écran et la page /recherche. Une pièce y a la carte de la boutique (photo, nom,
 * prix ; ProductCard) et la mention des visuels provisoires est dite une fois sous la grille
 * (visite du site du 08/12 : la recherche avait sa propre carte, une mention par pièce).
 */
import Link from "@/components/ui/Link";
import { Media } from "@/components/ui/Media";
import { formatPrice } from "@/lib/format";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useTexts } from "@/components/content/Texts";
import type { CatalogueTexts } from "@/lib/commerce/texts";
import type { SearchEntry, SearchKind } from "@/lib/search/match";

type Group = { kind: SearchKind; label: string; items: SearchEntry[] };

export function SearchResults({ groups, onNavigate, maxPieces = 8, maxRows = 6 }: { groups: Group[]; onNavigate?: () => void; maxPieces?: number; maxRows?: number }) {
  const locale = useLocale();
  const tc = useTexts<CatalogueTexts>("catalogue");
  return (
    <>
      {groups.map((g) => (
        <section key={g.kind} className={`search__group search__group--${g.kind}`} aria-labelledby={`resultats-${g.kind}`}>
          <h2 id={`resultats-${g.kind}`} className="t-label t-accent search__group-title">
            {g.label} <span className="t-soft">{g.items.length}</span>
          </h2>
          {g.kind === "piece" ? (
            <>
              <ul className="search__pieces">
                {g.items.slice(0, maxPieces).map((r) => (
                  <li key={r.href} className="product-card">
                    <Link href={r.href} className="product-card__link search__piece" onClick={onNavigate}>
                      {r.image ? (
                        <div className="product-card__media">
                          <Media image={r.image} ratio="portrait" sizes="(min-width: 64rem) 22vw, 45vw" decorative className="product-card__img" />
                        </div>
                      ) : null}
                      <span className="product-card__body">
                        <span className="t-body product-card__title">{r.title}</span>
                        {typeof r.price === "number" ? <span className="price">{formatPrice(r.price, locale)}</span> : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {g.items.slice(0, maxPieces).some((r) => r.image?.provisoire) ? <p className="t-note t-left visuels-provisoires">{tc.visuelsProvisoires}</p> : null}
            </>
          ) : (
            <ul className="search__list">
              {g.items.slice(0, maxRows).map((r) => (
                <li key={`${r.href}-${r.title}`}>
                  <Link href={r.href} className="search__row" onClick={onNavigate}>
                    <span className="search__row-title">{r.title}</span>
                    <span className="t-note">{r.note}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}
