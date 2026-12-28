"use client";
import Link from "@/components/ui/Link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCart } from "./CartProvider";
import { Media } from "@/components/ui/Media";
import { Icon } from "@/components/ui/Icon";
import { BoutonFermer } from "@/components/ui/BoutonFermer";
import { useTexts } from "@/components/content/Texts";
import { useLocale } from "@/components/providers/LocaleProvider";
import { deplier } from "@/lib/deploi";
import { formatPrice } from "@/lib/format";
import { shop } from "@/content/settings";
import { earliestGiftDate, latestGiftDate } from "@/lib/commerce/international";
import { longestLeadTime } from "@/lib/commerce/availability";
import { delaiText, fill, type CatalogueTexts, type CommerceTexts } from "@/lib/commerce/texts";
import type { Image } from "@/lib/commerce/types";
import { tailleEtCouleur } from "@/lib/commerce/couleurs";

type Suggestion = { handle: string; title: string; tagline: string; price: number; image: Image };

/**
 * Panier latéral : lignes (photo, taille, « Retirer », délai de fabrication de chaque pièce créée
 * sur demande, mention « visuel provisoire » des images générées, quantité écrite en clair),
 * suggestions, livraison offerte, cadeau, codes, détail des montants, accès au paiement.
 *
 * Le pied ne garde que le total et « Commander » : même sur un petit écran, la pièce ajoutée, sa
 * quantité et ses actions restent visibles (cahier des modifications du 27/10). La zone des lignes
 * défile à la molette malgré le défilement doux du site (data-lenis-prevent), et la pièce qui vient
 * d'être ajoutée est amenée à l'écran.
 */
export function CartDrawer() {
  const t = useTexts<CommerceTexts>("commerce").panier;
  const locale = useLocale();
  const tc = useTexts<CatalogueTexts>("catalogue");
  const { cart, isOpen, close, dispatch, busy, error, lastAdded } = useCart();
  const ref = useRef<HTMLDialogElement>(null);
  const [codesOpen, setCodesOpen] = useState(false);
  // les champs du cadeau se déplient quand la cliente vient de cocher la case, pas à l'ouverture du panier
  const cadeauCoche = useRef(false);
  const arriveeCadeau = useCallback((e: HTMLElement | null) => {
    if (cadeauCoche.current) deplier(e);
  }, []);
  const giftMessage = cart?.gift.message ?? "";
  const [message, setMessage] = useState(giftMessage);
  const [syncedMessage, setSyncedMessage] = useState(giftMessage);
  if (giftMessage !== syncedMessage) {
    setSyncedMessage(giftMessage);
    setMessage(giftMessage);
  }
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const lineKey = (cart?.lines ?? []).map((l) => l.productHandle).join(",");

  // pièces associées par la créatrice à celles du panier (rechargées quand le panier change)
  useEffect(() => {
    if (!isOpen || !lineKey) return;
    let cancelled = false;
    fetch(`/api/cart/suggestions?langue=${locale}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => !cancelled && setSuggestions(j.suggestions ?? []))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, lineKey, locale]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const lenis = (window as unknown as { __lenis?: { stop: () => void; start: () => void } }).__lenis;
    if (isOpen && !d.open) {
      d.showModal();
      lenis?.stop();
    } else if (!isOpen && d.open) {
      d.close();
      lenis?.start();
    }
  }, [isOpen]);

  // la pièce ajoutée à l'instant : visible tout de suite, même au bas d'un long panier (une fois
  // par ajout : un code ou l'emballage cadeau ne ramènent pas le panier vers elle)
  const shownAdd = useRef(0);
  useEffect(() => {
    if (!isOpen || !lastAdded || lastAdded.at === shownAdd.current) return;
    const line = ref.current?.querySelector(`[data-variant="${CSS.escape(lastAdded.variantId)}"]`);
    if (!line) return;
    shownAdd.current = lastAdded.at;
    line.scrollIntoView({ block: "nearest" });
  }, [isOpen, lastAdded, cart]);

  const lines = cart?.lines ?? [];
  const remaining = cart ? Math.max(0, cart.freeShippingThreshold - (cart.subtotal - (cart.discount?.amount ?? 0))) : shop.freeShippingThreshold;
  const progress = cart ? Math.min(1, (cart.subtotal - (cart.discount?.amount ?? 0)) / cart.freeShippingThreshold) : 0;
  // la commande part quand sa dernière pièce est prête
  const longest = longestLeadTime(lines.map((l) => l.leadTime));
  const gift = cart?.gift;
  const setGift = (patch: { hidePrices?: boolean; deliveryDate?: string | null }) => dispatch({ type: "gift", wrap: true, message, ...patch });

  return (
    <dialog
      ref={ref}
      className="drawer scene"
      data-theme="ivory"
      aria-labelledby="cart-title"
      onClose={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="drawer__panel">
        <header className="drawer__head">
          <h2 id="cart-title" className="t-h4">
            {cart?.totalQuantity ? fill(t.titreNombre, { n: cart.totalQuantity }) : t.titre}
          </h2>
          <BoutonFermer onClick={close} nom={t.fermer} />
        </header>

        {lines.length === 0 ? (
          <div className="drawer__empty stack-m">
            <p className="t-lead t-center">{t.vide}</p>
            <Link href="/boutique" className="btn btn--block" onClick={close}>
              {t.videAction}
            </Link>
          </div>
        ) : (
          <>
            <div className="drawer__body" data-lenis-prevent>
              <div className="drawer__shipping">
                {/* l'information de livraison, avec son colis (cahier du 23/11 : une icône seulement là où elle aide) */}
                <p className="t-note drawer__livraison">
                  <Icon name="colis" className="icone" />
                  <span>{remaining > 0 ? fill(t.livraisonSeuil, { seuil: formatPrice(cart?.freeShippingThreshold ?? shop.freeShippingThreshold, locale) }) : t.livraisonOfferte}</span>
                </p>
                <div className="drawer__progress" aria-hidden="true">
                  <span style={{ transform: `scaleX(${progress})` }} />
                </div>
              </div>

              <ul className="drawer__lines">
                {lines.map((l) => (
                  <li key={l.id} className="cart-line" data-variant={l.variantId}>
                    <Link href={`/boutique/${l.productHandle}`} onClick={close} className="cart-line__media" tabIndex={-1} aria-hidden="true">
                      <Media image={l.image} ratio="portrait" sizes="6rem" decorative />
                    </Link>
                    <div className="cart-line__info">
                      <div className="cart-line__top">
                        <Link href={`/boutique/${l.productHandle}`} onClick={close} className="t-body cart-line__title">
                          {l.title}
                        </Link>
                        <span className="price">{formatPrice(l.unitPrice * l.quantity, locale)}</span>
                      </div>
                      <div className="cart-line__row">
                        <p className="t-note t-soft cart-line__meta">{fill(t.taille, { taille: tailleEtCouleur(l.size, l.color, tc.couleurs) })}</p>
                        <button type="button" className="link link--quiet" disabled={busy} onClick={() => dispatch({ type: "remove", lineId: l.id }, { announce: fill(t.retiree, { piece: l.title }) })}>
                          {t.retirer}
                        </button>
                      </div>
                      <p className="t-note t-left cart-line__lead">{fill(t.delaiLigne, { delai: delaiText(tc, l.leadTime) })}</p>
                      <div className="cart-line__qty">
                        <span className="t-note t-soft" aria-hidden="true">
                          {t.quantiteLibelle}
                        </span>
                        <div className="qty" role="group" aria-label={fill(t.quantite, { piece: l.title })}>
                          <button type="button" className="icon-btn" disabled={busy} onClick={() => dispatch({ type: "update", lineId: l.id, quantity: l.quantity - 1 })} aria-label={t.moins}>
                            <Icon name="minus" />
                          </button>
                          <span aria-live="polite">{l.quantity}</span>
                          <button type="button" className="icon-btn" disabled={busy} onClick={() => dispatch({ type: "update", lineId: l.id, quantity: l.quantity + 1 })} aria-label={t.plus}>
                            <Icon name="plus" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="drawer__gift">
                <label className="check">
                  <input type="checkbox" checked={cart?.gift.wrap ?? false} onChange={(e) => {
                      cadeauCoche.current = e.target.checked;
                      dispatch({ type: "gift", wrap: e.target.checked, message });
                    }}
                  />
                  <span>{fill(t.cadeau, { prix: formatPrice(shop.giftWrapPrice, locale) })}</span>
                </label>
                {cart?.gift.wrap ? (
                  <div ref={arriveeCadeau} className="field">
                    <label htmlFor="gift-message" className="field__label">
                      {t.message}
                    </label>
                    <textarea
                      id="gift-message"
                      className="field__input"
                      maxLength={300}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      onBlur={() => message !== cart.gift.message && dispatch({ type: "gift", wrap: true, message })}
                      placeholder={t.messageAide}
                    />
                    <span className="field__hint">{fill(t.caracteres, { n: 300 - message.length })}</span>
                  </div>
                ) : null}
                {gift?.wrap ? (
                  <div ref={arriveeCadeau} className="drawer__gift">
                    <label className="check">
                      <input type="checkbox" checked={gift.hidePrices !== false} onChange={(e) => setGift({ hidePrices: e.target.checked })} />
                      <span>{t.masquerPrix}</span>
                    </label>
                    <div className="field">
                      <label htmlFor="gift-date" className="field__label">
                        {t.date}
                      </label>
                      <input
                        id="gift-date"
                        type="date"
                        className="field__input"
                        min={earliestGiftDate(longest?.max ?? 0)}
                        max={latestGiftDate()}
                        value={gift.deliveryDate ?? ""}
                        onChange={(e) => setGift({ deliveryDate: e.target.value || null })}
                      />
                      <span className="field__hint">{t.dateAide}</span>
                    </div>
                  </div>
                ) : null}
              </div>

              {suggestions.length ? (
                <section className="drawer__suggest" aria-labelledby="suggest-title">
                  <h3 id="suggest-title" className="t-h4">
                    {t.suggestions}
                  </h3>
                  <ul className="drawer__suggest-list">
                    {suggestions.map((s) => (
                      <li key={s.handle} className="suggest">
                        <Link href={`/boutique/${s.handle}`} onClick={close} className="suggest__link">
                          <Media image={s.image} ratio="portrait" sizes="5rem" decorative />
                          <span className="suggest__text">
                            <span className="t-body">{s.title}</span>
                            <span className="price">{formatPrice(s.price, locale)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <details className="disclosure" open={codesOpen} onToggle={(e) => setCodesOpen((e.target as HTMLDetailsElement).open)}>
                <summary>{t.codes}</summary>
                <div className="disclosure__body stack">
                  <CodeForm label={t.codeAvantage} t={t} current={cart?.discount?.code} onSubmit={(code) => dispatch({ type: "discount", code })} busy={busy} />
                  <CodeForm label={t.carteCadeau} t={t} current={cart?.giftCard?.code} onSubmit={(code) => dispatch({ type: "giftCard", code })} busy={busy} />
                </div>
              </details>

              <section className="drawer__summary" aria-label={t.detail}>
                <dl className="totals">
                  <div>
                    <dt>{t.sousTotal}</dt>
                    <dd>{formatPrice(cart!.subtotal, locale)}</dd>
                  </div>
                  {cart?.discount ? (
                    <div>
                      <dt>{cart.discount.label}</dt>
                      <dd>− {formatPrice(cart.discount.amount, locale)}</dd>
                    </div>
                  ) : null}
                  {cart?.gift.wrap ? (
                    <div>
                      <dt>{t.emballage}</dt>
                      <dd>{formatPrice(cart.giftWrapPrice, locale)}</dd>
                    </div>
                  ) : null}
                  {cart?.giftCard ? (
                    <div>
                      <dt>{t.carteCadeau}</dt>
                      <dd>− {formatPrice(cart.giftCard.amount, locale)}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt>{t.livraison}</dt>
                    <dd>{cart?.shippingEstimate === 0 ? t.offerte : t.calculee}</dd>
                  </div>
                </dl>
                {/* code gardé mais sans effet (panier passé sous l'achat minimum, code terminé) : dit près du total */}
                {cart?.codeSansEffet ? (
                  <p className="t-note t-left">
                    {cart.codeSansEffet.raison === "minimum" ? fill(t.codeSansEffet.minimum, { code: cart.codeSansEffet.code, minimum: formatPrice(cart.codeSansEffet.minimum, locale) }) : fill(t.codeSansEffet.fini, { code: cart.codeSansEffet.code })}
                  </p>
                ) : null}
                {longest ? <p className="t-note t-left">{fill(t.surDemande, { delai: delaiText(tc, longest) })}</p> : null}
                <p className="t-note t-soft drawer__pay">{t.moyens}</p>
              </section>
            </div>

            <footer className="drawer__foot">
              {error ? (
                <p className="field__error" role="alert">
                  {error}
                </p>
              ) : null}
              <dl className="totals drawer__total">
                {/* la livraison se calcule à la commande : ce total ne la compte pas encore, il le dit */}
                <div className="totals__total">
                  <dt>{cart?.shippingEstimate === 0 ? t.total : t.totalHorsLivraison}</dt>
                  <dd>{formatPrice(cart!.total, locale)}</dd>
                </div>
              </dl>
              <Link href={cart?.checkoutUrl ?? "/commande"} className="btn btn--solid btn--block" onClick={close}>
                {t.commander}
              </Link>
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}

function CodeForm({ label, t, current, onSubmit, busy }: { label: string; t: CommerceTexts["panier"]; current?: string; onSubmit: (code: string) => void; busy: boolean }) {
  const [value, setValue] = useState("");
  const champ = useRef<HTMLInputElement>(null);
  const id = `code-${label.replace(/[^\p{L}\d]+/gu, "-").toLowerCase()}`;
  if (current) {
    return (
      <p className="cart-code">
        <span className="t-label">{fill(t.codeApplique, { type: label, code: current })}</span>
        <button type="button" className="link link--quiet" onClick={() => onSubmit("")}>
          {t.retirer}
        </button>
      </p>
    );
  }
  return (
    <form
      className="cart-code"
      onSubmit={(e) => {
        e.preventDefault();
        // bouton jamais grisé : sans code, « Appliquer » ramène simplement dans le champ
        if (value.trim()) onSubmit(value.trim());
        else champ.current?.focus();
      }}
    >
      <div className="field cart-code__field">
        <label htmlFor={id} className="field__label">
          {label}
        </label>
        <input ref={champ} id={id} className="field__input" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" autoCapitalize="characters" />
      </div>
      <button type="submit" className="btn btn--outline" disabled={busy}>
        {t.appliquer}
      </button>
    </form>
  );
}
