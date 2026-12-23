"use client";
/**
 * Les cinq rubriques de l'espace « Mon compte » (23/12, sept auparavant) : les commandes et leurs
 * certificats, les informations (coordonnées, anniversaire, adresses), les tailles, les envies, les
 * préférences et les données. Les commandes montrent la frise de leur confection (OrderStages,
 * document « suivi-commande ») ; les certificats leur numéro de création (document « certificat »).
 * Ces deux documents sont transmis par le TextsRoot de la page /compte. La réponse d'un
 * enregistrement s'affiche à côté du bouton qui l'a demandé.
 */
import { useEffect, useRef, useState } from "react";
import Link from "@/components/ui/Link";
import { formatDate, formatPrice } from "@/lib/format";
import { useWishlist } from "@/components/commerce/WishlistProvider";
import { useConsent } from "@/components/consent/ConsentProvider";
import { useTexts } from "@/components/content/Texts";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useChampsManquants } from "@/components/ui/useChampsManquants";
import { AddressField } from "@/components/commerce/AddressField";
import { OrderStages, type SuiviTexts } from "@/components/commerce/OrderStages";
import { accountCopy as t } from "@/content/fr/account";
import { shop } from "@/content/settings";
import { deplier, replier } from "@/lib/deploi";
import { delaiText, fill, type CatalogueTexts } from "@/lib/commerce/texts";
import { tailleDuCertificat, tailleEtCouleur } from "@/lib/commerce/couleurs";
import type { Order } from "@/lib/commerce/types";
import type { OrderTimeline } from "@/lib/customers/order-timeline";
import type { Address, CustomerProfile, Sizes } from "@/lib/customers/types";
import type { PublicCertificate } from "@/lib/certificates";

type CertificatTexts = typeof import("@/content/site/fr/certificat.json");

export type AccountOrder = Order & { statusLabel: string; trackingUrl: string | null; followUrl?: string; timeline: OrderTimeline };

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;
const COUNTRIES = shop.countries;

async function send<T>(url: string, method: string, body?: unknown): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
  const data = res ? await res.json().catch(() => ({})) : {};
  return { ok: Boolean(res?.ok), data };
}

const enregistrerProfil = (patch: Record<string, unknown>) => send<{ profile: CustomerProfile }>("/api/account/profile", "PATCH", patch);

type Reponse = { ok: boolean; texte: string } | null;
/** « C'est enregistré », ou ce qui a manqué, à côté du bouton. */
function Retour({ reponse }: { reponse: Reponse }) {
  return reponse ? (
    <p className={reponse.ok ? "t-note" : "field__error"} role={reponse.ok ? "status" : "alert"}>
      {reponse.texte}
    </p>
  ) : null;
}

// ------------------------------------------------------------------ commandes et certificats
export function OrdersPanel({ orders, certificates }: { orders: AccountOrder[]; certificates: PublicCertificate[] }) {
  const stages = useTexts<SuiviTexts>("suivi-commande").frise;
  const locale = useLocale();
  const catalogue = useTexts<CatalogueTexts>("catalogue");
  return (
    <div className="account__parties">
      {orders.length ? (
        <>
          <ul className="orders">
            {orders.map((o) => (
              <li key={o.id} className="order">
                <div className="order__head">
                  <h3 className="t-h3">{t.orders.title(o.number)}</h3>
                  <span className="t-note">{formatDate(o.createdAt, locale)}</span>
                </div>
                <OrderStages
                  timeline={o.timeline}
                  t={stages}
                  delai={o.timeline.leadTime ? delaiText(catalogue, o.timeline.leadTime) : null}
                  label={t.orders.stages(o.number)}
                  locale={locale}
                />
                <ul className="order__lines">
                  {o.lines.map((l, i) => (
                    <li key={i} className="t-body">
                      <Link href={`/boutique/${l.handle}`} className="link-plain">
                        {l.title}
                      </Link>{" "}
                      · {t.orders.size(tailleEtCouleur(l.size, l.color, catalogue.couleurs))}
                    </li>
                  ))}
                </ul>
                <p className="price">
                  {t.orders.total} {formatPrice(o.total, locale)}
                </p>
                {o.trackingUrl ? (
                  <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer" className="link">
                    {t.orders.track} ({o.shipping.carrier} {o.shipping.tracking})
                  </a>
                ) : null}
                {o.followUrl ? (
                  <Link href={o.followUrl} className="link">
                    {t.orders.follow}
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="stack">
            <h3 className="t-h4">{t.orders.returns}</h3>
            <p className="t-body">{t.orders.returnsNote}</p>
          </div>
        </>
      ) : (
        <div className="stack-m">
          <p className="t-body">{t.orders.empty}</p>
          <Link href="/boutique" className="btn">
            {t.orders.shop}
          </Link>
        </div>
      )}
      <Certificats certificates={certificates} />
    </div>
  );
}

function Certificats({ certificates }: { certificates: PublicCertificate[] }) {
  const tc = useTexts<CertificatTexts>("certificat");
  const catalogue = useTexts<CatalogueTexts>("catalogue");
  const locale = useLocale();
  // sans certificat, la seule chose utile : comment rattacher une pièce offerte
  if (!certificates.length) return <p className="t-note">{t.certificates.gift}</p>;
  return (
    <section id="certificats" className="stack-m" aria-labelledby="certificats-titre">
      <h3 id="certificats-titre" className="t-h4">
        {t.certificates.titre}
      </h3>
      <p className="t-body">{t.certificates.intro}</p>
      <ul className="certificates">
        {certificates.map((c) => (
          <li key={c.serial} className="certificates__item">
            <div className="stack-s">
              <h4 className="t-body">{c.productTitle}</h4>
              <p className="t-note">
                {[c.creation ? fill(tc.creation, { numero: c.creation }) : null, c.size ? t.orders.size(tailleDuCertificat(c.size, catalogue.couleurs)) : null, formatDate(c.madeOn, locale)].filter(Boolean).join(" · ")}
              </p>
            </div>
            <p className="t-label certificates__serial">{c.serial}</p>
            <Link href={`/certificat/${c.serial}`} className="link">
              {t.certificates.open}
            </Link>
          </li>
        ))}
      </ul>
      <p className="t-note">{t.certificates.gift}</p>
    </section>
  );
}

// ------------------------------------------------------------------ informations : coordonnées et adresses
export function InfosPanel({ profile, onSaved, addresses, onAddresses }: { profile: CustomerProfile; onSaved: (p: CustomerProfile) => void; addresses: Address[]; onAddresses: (a: Address[]) => void }) {
  return (
    <div className="account__parties">
      <Coordonnees profile={profile} onSaved={onSaved} />
      <Adresses profile={profile} addresses={addresses} onAddresses={onAddresses} />
    </div>
  );
}

const MOIS = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2024, i, 1)).toLocaleDateString("fr-FR", { month: "long", timeZone: "UTC" }));
const JOURS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, "0"));
/** Le compte est réservé aux personnes d'au moins quinze ans (conditions générales d'utilisation). */
const anneesDe = (choisie?: string) => {
  const derniere = new Date().getFullYear() - 15;
  const annees = Array.from({ length: 90 }, (_, i) => String(derniere - i));
  return choisie && !annees.includes(choisie) ? [choisie, ...annees] : annees;
};

function Coordonnees({ profile, onSaved }: { profile: CustomerProfile; onSaved: (p: CustomerProfile) => void }) {
  const [reponse, setReponse] = useState<Reponse>(null);
  const [date, setDate] = useState<string | null>(null);
  const [annee, mois, jour] = (profile.birthday ?? "").split("-");
  const listes = [
    { nom: "jour", label: t.profile.jour, auto: "bday-day", valeur: jour, options: JOURS.map((j) => [j, String(Number(j))]) },
    { nom: "mois", label: t.profile.mois, auto: "bday-month", valeur: mois, options: MOIS.map((m, i) => [String(i + 1).padStart(2, "0"), m]) },
    { nom: "annee", label: t.profile.annee, auto: "bday-year", valeur: annee, options: anneesDe(annee).map((a) => [a, a]) },
  ];

  return (
    <form
      className="stack-m"
      noValidate
      onChange={() => {
        setReponse(null);
        setDate(null);
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const lu = (k: string) => String(f.get(k) ?? "").trim();
        const [j, m, a] = [lu("jour"), lu("mois"), lu("annee")];
        const remplis = [j, m, a].filter(Boolean).length;
        const existe = remplis === 3 && new Date(Date.UTC(Number(a), Number(m) - 1, Number(j))).getUTCDate() === Number(j);
        if (remplis && !existe) {
          setReponse(null);
          setDate(remplis < 3 ? t.profile.birthdayErreur : t.profile.birthdayInexistante);
          form.querySelector<HTMLSelectElement>(!j || remplis === 3 ? "#pf-jour" : !m ? "#pf-mois" : "#pf-annee")?.focus();
          return;
        }
        const r = await enregistrerProfil({ firstName: lu("firstName") || null, lastName: lu("lastName") || null, phone: lu("phone") || null, birthday: remplis ? `${a}-${m}-${j}` : null });
        setReponse({ ok: r.ok, texte: r.ok ? t.profile.saved : (r.data.error ?? t.profile.erreur) });
        if (r.ok) onSaved(r.data.profile);
      }}
    >
      <h3 className="t-h4">{t.profile.identity}</h3>
      <div className="form__row">
        <div className="field">
          <label className="field__label" htmlFor="pf-first">
            {t.profile.firstName}
          </label>
          <input id="pf-first" name="firstName" className="field__input" autoComplete="given-name" defaultValue={profile.firstName ?? ""} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="pf-last">
            {t.profile.lastName}
          </label>
          <input id="pf-last" name="lastName" className="field__input" autoComplete="family-name" defaultValue={profile.lastName ?? ""} />
        </div>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="pf-phone">
          {t.profile.phone}
        </label>
        <input id="pf-phone" name="phone" className="field__input" type="tel" autoComplete="tel" defaultValue={profile.phone ?? ""} />
      </div>
      {/* trois listes plutôt que le calendrier du navigateur : une année de naissance s'y trouve en deux gestes */}
      <fieldset className="field anniversaire" aria-describedby="pf-date-aide">
        <legend className="field__label">{t.profile.birthday}</legend>
        <div className="anniversaire__listes">
          {listes.map((l) => (
            <select
              key={l.nom}
              id={`pf-${l.nom}`}
              name={l.nom}
              className="field__input"
              aria-label={l.label}
              autoComplete={l.auto}
              defaultValue={l.valeur ?? ""}
              aria-invalid={date ? true : undefined}
              aria-describedby={date ? "pf-date-erreur" : undefined}
            >
              <option value="">{l.label}</option>
              {l.options.map(([valeur, nom]) => (
                <option key={valeur} value={valeur}>
                  {nom}
                </option>
              ))}
            </select>
          ))}
        </div>
        {date ? (
          <p id="pf-date-erreur" className="field__error" role="alert">
            {date}
          </p>
        ) : null}
        <p id="pf-date-aide" className="field__hint">
          {t.profile.birthdayHint}
        </p>
      </fieldset>
      <div className="account__actions">
        <button type="submit" className="btn">
          {t.profile.save}
        </button>
        <Retour reponse={reponse} />
      </div>
    </form>
  );
}

type Brouillon = Omit<Address, "id"> & { id?: string };

function Adresses({ profile, addresses, onAddresses }: { profile: CustomerProfile; addresses: Address[]; onAddresses: (a: Address[]) => void }) {
  const [draft, setDraft] = useState<Brouillon | null>(null);
  const [reponse, setReponse] = useState<Reponse>(null);
  const ajouter = useRef<HTMLButtonElement>(null);
  // l'adresse en cours de modification laisse sa place à son formulaire
  const affichees = addresses.filter((a) => a.id !== draft?.id);

  const ouvrir = (a: Brouillon) => {
    setReponse(null);
    setDraft(a);
  };
  const fermer = (r: Reponse) => {
    setDraft(null);
    setReponse(r);
    requestAnimationFrame(() => ajouter.current?.focus({ preventScroll: true }));
  };

  return (
    <section id="adresses" className="stack-m" aria-labelledby="adresses-titre">
      <h3 id="adresses-titre" className="t-h4">
        {t.addresses.titre}
      </h3>
      {affichees.length ? (
        <ul className="addresses">
          {affichees.map((a) => (
            <li key={a.id} className="address">
              {a.label || (a.isDefault && addresses.length > 1) ? <p className="t-note">{[a.label, a.isDefault && addresses.length > 1 ? t.addresses.default : null].filter(Boolean).join(" · ")}</p> : null}
              <address className="t-body">
                {a.firstName} {a.lastName}
                <br />
                {a.line1}
                {a.line2 ? (
                  <>
                    <br />
                    {a.line2}
                  </>
                ) : null}
                <br />
                {a.postalCode} {a.city}, {COUNTRIES.find((c) => c.code === a.country)?.name ?? a.country}
                {a.phone ? (
                  <>
                    <br />
                    {a.phone}
                  </>
                ) : null}
              </address>
              <div className="address__actions">
                <button type="button" className="link link--quiet" onClick={() => ouvrir(a)} aria-label={`${t.addresses.edit} : ${a.line1}`}>
                  {t.addresses.edit}
                </button>
                <button
                  type="button"
                  className="link link--quiet"
                  aria-label={`${t.addresses.remove} : ${a.line1}`}
                  onClick={async () => {
                    const r = await send<{ addresses: Address[] }>(`/api/account/addresses?id=${encodeURIComponent(a.id)}`, "DELETE");
                    setReponse(r.ok ? null : { ok: false, texte: t.profile.erreur });
                    if (r.ok) onAddresses(r.data.addresses);
                  }}
                >
                  {t.addresses.remove}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : !draft ? (
        <p className="t-body">{t.addresses.empty}</p>
      ) : null}
      {draft ? (
        <AdresseForm key={draft.id ?? "nouvelle"} depart={draft} onAddresses={onAddresses} onFini={fermer} />
      ) : (
        <div className="account__actions">
          <button
            ref={ajouter}
            type="button"
            className={addresses.length ? "btn btn--outline" : "btn"}
            onClick={() =>
              ouvrir({ label: null, firstName: profile.firstName ?? "", lastName: profile.lastName ?? "", line1: "", line2: null, postalCode: "", city: "", country: "FR", phone: profile.phone, isDefault: !addresses.length })
            }
          >
            {t.addresses.add}
          </button>
          <Retour reponse={reponse} />
        </div>
      )}
    </section>
  );
}

type ChampAdresse = keyof typeof t.addresses.manquants;

/** Une adresse, avec les mêmes suggestions pendant la saisie que la commande. */
function AdresseForm({ depart, onAddresses, onFini }: { depart: Brouillon; onAddresses: (a: Address[]) => void; onFini: (r: Reponse) => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [zip, setZip] = useState(depart.postalCode);
  const [city, setCity] = useState(depart.city);
  const [country, setCountry] = useState(depart.country);
  const [error, setError] = useState<string | null>(null);
  const { manquants, verifier, effacer } = useChampsManquants<ChampAdresse>();

  // le formulaire se déplie, le curseur attend dans le premier champ à remplir
  useEffect(() => {
    deplier(form.current);
    const champs = [...(form.current?.querySelectorAll<HTMLInputElement>("input[required]") ?? [])];
    (champs.find((c) => !c.value) ?? champs[0])?.focus({ preventScroll: true });
  }, []);

  const erreurId = (nom: ChampAdresse) => `ad-${nom}-erreur`;
  const erreur = (nom: ChampAdresse) =>
    manquants[nom] ? (
      <p id={erreurId(nom)} className="field__error">
        {t.addresses.manquants[nom]}
      </p>
    ) : null;
  const relie = (nom: ChampAdresse) => ({ "aria-invalid": manquants[nom] || undefined, "aria-describedby": manquants[nom] ? erreurId(nom) : undefined });
  const c = t.addresses.fields;

  return (
    <form
      ref={form}
      className="stack-m"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!verifier(e.currentTarget)) return;
        const f = new FormData(e.currentTarget);
        const lu = (k: string) => String(f.get(k) ?? "").trim();
        setError(null);
        const r = await send<{ addresses: Address[] }>("/api/account/addresses", "PUT", {
          id: depart.id,
          label: lu("label") || null,
          firstName: lu("firstName"),
          lastName: lu("lastName"),
          line1: lu("line1"),
          line2: lu("line2") || null,
          postalCode: lu("postalCode"),
          city: lu("city"),
          country,
          phone: lu("phone") || null,
          isDefault: f.get("isDefault") === "on",
        });
        if (!r.ok) return setError(r.data.error ?? t.profile.erreur);
        onAddresses(r.data.addresses);
        replier(form.current, () => onFini({ ok: true, texte: t.addresses.saved }));
      }}
    >
      <div className="form__row">
        <div className="field">
          <label className="field__label" htmlFor="ad-first">
            {c.firstName}
          </label>
          <input id="ad-first" name="firstName" className="field__input" required autoComplete="given-name" defaultValue={depart.firstName} onInput={() => effacer("firstName")} {...relie("firstName")} />
          {erreur("firstName")}
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ad-last">
            {c.lastName}
          </label>
          <input id="ad-last" name="lastName" className="field__input" required autoComplete="family-name" defaultValue={depart.lastName} onInput={() => effacer("lastName")} {...relie("lastName")} />
          {erreur("lastName")}
        </div>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="ad-line1">
          {c.line1}
        </label>
        <AddressField
          id="ad-line1"
          name="line1"
          defaultValue={depart.line1}
          country={country}
          onPick={(a) => {
            setZip(a.postalCode);
            setCity(a.city);
            effacer("postalCode");
            effacer("city");
          }}
          invalid={manquants.line1}
          describedBy={manquants.line1 ? erreurId("line1") : undefined}
          onEdit={() => effacer("line1")}
        />
        {erreur("line1")}
      </div>
      <div className="field">
        <label className="field__label" htmlFor="ad-line2">
          {c.line2}
        </label>
        <input id="ad-line2" name="line2" className="field__input" autoComplete="address-line2" defaultValue={depart.line2 ?? ""} />
      </div>
      <div className="form__row form__row--3">
        <div className="field">
          <label className="field__label" htmlFor="ad-zip">
            {c.postalCode}
          </label>
          <input
            id="ad-zip"
            name="postalCode"
            className="field__input"
            required
            autoComplete="postal-code"
            inputMode={country === "FR" ? "numeric" : undefined}
            value={zip}
            onChange={(e) => {
              setZip(e.target.value);
              effacer("postalCode");
            }}
            {...relie("postalCode")}
          />
          {erreur("postalCode")}
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ad-city">
            {c.city}
          </label>
          <input
            id="ad-city"
            name="city"
            className="field__input"
            required
            autoComplete="address-level2"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              effacer("city");
            }}
            {...relie("city")}
          />
          {erreur("city")}
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ad-country">
            {c.country}
          </label>
          <select id="ad-country" className="field__input" autoComplete="country" value={country} onChange={(e) => setCountry(e.target.value)}>
            {COUNTRIES.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="form__row">
        <div className="field">
          <label className="field__label" htmlFor="ad-phone">
            {c.phone}
          </label>
          <input id="ad-phone" name="phone" className="field__input" type="tel" autoComplete="tel" defaultValue={depart.phone ?? ""} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ad-label">
            {c.label}
          </label>
          <input id="ad-label" name="label" className="field__input" autoComplete="off" defaultValue={depart.label ?? ""} aria-describedby="ad-label-aide" />
          <p id="ad-label-aide" className="field__hint">
            {t.addresses.labelAide}
          </p>
        </div>
      </div>
      <label className="check t-note">
        <input type="checkbox" name="isDefault" defaultChecked={depart.isDefault} />
        <span>{t.addresses.parDefaut}</span>
      </label>
      {error ? (
        <p className="field__error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="account__actions">
        <button type="submit" className="btn">
          {t.addresses.save}
        </button>
        <button type="button" className="link link--quiet" onClick={() => replier(form.current, () => onFini(null))}>
          {t.addresses.cancel}
        </button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ tailles
const MESURES = ["poitrine", "taille", "hanches", "stature"] as const;

export function SizesPanel({ profile, onSaved }: { profile: CustomerProfile; onSaved: (p: CustomerProfile) => void }) {
  const [reponse, setReponse] = useState<Reponse>(null);
  const s = profile.sizes ?? {};
  return (
    <form
      className="account__parties"
      noValidate
      onChange={() => setReponse(null)}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const lu = (k: string) => String(f.get(k) ?? "").trim();
        const mesures: NonNullable<Sizes["mesures"]> = {};
        for (const k of MESURES) {
          const cm = Math.round(Number(lu(k).replace(",", ".")));
          if (!lu(k)) continue;
          if (!(cm >= 40 && cm <= 220)) {
            setReponse({ ok: false, texte: t.sizes.mesureErreur });
            form.querySelector<HTMLInputElement>(`#m-${k}`)?.focus();
            return;
          }
          mesures[k] = cm;
        }
        const tailles = Object.fromEntries((["haut", "bas", "robe"] as const).map((k) => [k, lu(k)]).filter(([, v]) => v));
        const r = await enregistrerProfil({ sizes: { ...tailles, ...(Object.keys(mesures).length ? { mesures } : {}) } });
        setReponse({ ok: r.ok, texte: r.ok ? t.sizes.saved : (r.data.error ?? t.profile.erreur) });
        if (r.ok) onSaved(r.data.profile);
      }}
    >
      <div className="stack-m">
        <p className="t-body">{t.sizes.intro}</p>
        <div className="form__row form__row--3">
          {(["haut", "bas", "robe"] as const).map((k) => (
            <div key={k} className="field">
              <label className="field__label" htmlFor={`size-${k}`}>
                {t.sizes[k]}
              </label>
              <select id={`size-${k}`} name={k} className="field__input" defaultValue={s[k] ?? ""}>
                <option value="">{t.sizes.choisir}</option>
                {SIZES.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>
      <div className="stack-m">
        <h3 className="t-h4">{t.sizes.mesures}</h3>
        <div className="form__row form__row--4">
          {MESURES.map((k) => (
            <div key={k} className="field">
              <label className="field__label" htmlFor={`m-${k}`}>
                {t.sizes[k]}
              </label>
              <input id={`m-${k}`} name={k} className="field__input" inputMode="numeric" autoComplete="off" maxLength={5} defaultValue={s.mesures?.[k] ?? ""} />
            </div>
          ))}
        </div>
        <Link href="/trouver-ma-taille" className="link">
          {t.sizes.finder}
        </Link>
      </div>
      <div className="account__actions">
        <button type="submit" className="btn">
          {t.sizes.save}
        </button>
        <Retour reponse={reponse} />
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ envies
export function WishPanel() {
  const { handles } = useWishlist();
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [reponse, setReponse] = useState<Reponse>(null);
  if (!handles.length) {
    return (
      <div className="stack-m">
        <p className="t-body">{t.wish.count(0)}</p>
        <Link href="/boutique" className="btn">
          {t.wish.shop}
        </Link>
      </div>
    );
  }
  return (
    <div className="account__parties">
      <div className="stack-m">
        <p className="t-body">{t.wish.count(handles.length)}</p>
        <Link href="/liste-envies" className="btn">
          {t.wish.see}
        </Link>
      </div>
      <div className="stack-m">
        <h3 className="t-h4">{t.wish.share}</h3>
        <p className="t-body">{t.wish.shareHint}</p>
        {shareUrl ? (
          <div className="share-link">
            <input className="field__input" readOnly value={shareUrl} aria-label={t.wish.link} onFocus={(e) => e.currentTarget.select()} />
            <button
              type="button"
              className="btn btn--outline"
              onClick={async () => {
                await navigator.clipboard?.writeText(shareUrl).catch(() => {});
                setReponse({ ok: true, texte: t.wish.copied });
              }}
            >
              {t.wish.copy}
            </button>
            <button
              type="button"
              className="link link--quiet"
              onClick={async () => {
                const r = await send("/api/account/wishlist/share", "DELETE");
                setReponse(r.ok ? null : { ok: false, texte: t.profile.erreur });
                if (r.ok) setShareUrl(null);
              }}
            >
              {t.wish.unshare}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn--outline"
            onClick={async () => {
              const r = await send<{ url: string }>("/api/account/wishlist/share", "POST");
              setReponse(r.ok ? null : { ok: false, texte: t.wish.erreur });
              if (r.ok) setShareUrl(r.data.url);
            }}
          >
            {t.wish.create}
          </button>
        )}
        <Retour reponse={reponse} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ préférences et données
type Preference = "marketingEmail" | "personalization" | "cercleMember";

export function PreferencesPanel({ profile, onSaved, onDeleted }: { profile: CustomerProfile; onSaved: (p: CustomerProfile) => void; onDeleted: () => void }) {
  /** le choix en cours d'enregistrement s'affiche tout de suite ; refusé, il revient */
  const [enCours, setEnCours] = useState<Partial<Record<Preference, boolean>>>({});
  const [reponse, setReponse] = useState<{ cle: Preference; r: Reponse } | null>(null);
  const { has, openSettings } = useConsent();
  const changer = async (cle: Preference, valeur: boolean) => {
    setEnCours((x) => ({ ...x, [cle]: valeur }));
    setReponse(null);
    const r = await enregistrerProfil({ [cle]: valeur });
    if (r.ok) onSaved(r.data.profile);
    setEnCours((x) => ({ ...x, [cle]: undefined }));
    setReponse({ cle, r: { ok: r.ok, texte: r.ok ? t.profile.saved : (r.data.error ?? t.profile.erreur) } });
  };
  return (
    <div className="account__parties">
      <div className="stack-m">
        <h3 className="t-h4">{t.profile.preferences}</h3>
        {(
          [
            ["marketingEmail", t.profile.marketing, t.profile.marketingHint],
            ["personalization", t.profile.personalization, t.profile.personalizationHint],
            ["cercleMember", t.profile.cercle, t.profile.cercleHint],
          ] as const
        ).map(([cle, label, hint]) => (
          <div key={cle} className="pref">
            <label className="switch">
              <input type="checkbox" role="switch" checked={enCours[cle] ?? Boolean(profile[cle])} onChange={(e) => void changer(cle, e.target.checked)} aria-describedby={`pref-${cle}`} />
              <span className="switch__track" aria-hidden="true" />
              <span className="t-body">{label}</span>
            </label>
            <p id={`pref-${cle}`} className="t-note">
              {hint}
              {cle === "personalization" && profile.personalization && !has("personalization") ? (
                <>
                  {" "}
                  {t.profile.personalizationCookies}
                  <button type="button" className="text-link" onClick={openSettings}>
                    {t.profile.personalizationModifier}
                  </button>
                  .
                </>
              ) : null}
            </p>
            {reponse?.cle === cle ? <Retour reponse={reponse.r} /> : null}
          </div>
        ))}
      </div>
      <Donnees onDeleted={onDeleted} />
    </div>
  );
}

function Donnees({ onDeleted }: { onDeleted: () => void }) {
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { openSettings } = useConsent();
  return (
    <section id="donnees" className="stack-m" aria-labelledby="donnees-titre">
      <h3 id="donnees-titre" className="t-h4">
        {t.data.titre}
      </h3>
      <p className="t-body">{t.data.intro}</p>
      <div className="stack">
        <a href="/api/account/export" className="btn btn--outline" download>
          {t.data.export}
        </a>
        <p className="t-note">{t.data.exportHint}</p>
      </div>
      <div className="account__actions">
        <button type="button" className="link" onClick={openSettings}>
          {t.data.cookies}
        </button>
        <Link href="/confidentialite" className="link">
          {t.data.privacy}
        </Link>
      </div>
      {/* replié : la suppression se cherche, elle ne se croise pas */}
      <details className="disclosure">
        <summary>{t.data.delete}</summary>
        <form
          className="disclosure__body stack-m"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            const r = await send("/api/account/delete", "POST", { confirm });
            if (!r.ok) return setError(r.data.error ?? t.data.deleteErreur);
            onDeleted();
          }}
        >
          <p className="t-body">{t.data.deleteHint}</p>
          <div className="field">
            <label className="field__label" htmlFor="delete-confirm">
              {t.data.deleteConfirm}
            </label>
            <input id="delete-confirm" className="field__input" autoComplete="off" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          {error ? (
            <p className="field__error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="btn btn--outline">
            {t.data.deleteButton}
          </button>
        </form>
      </details>
    </section>
  );
}
