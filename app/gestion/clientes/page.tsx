import { customersMode } from "@/lib/customers";
import { compterParSegment, estSegmentCRM, libelleLettre, listerContacts, SEGMENTS_CRM, type SegmentCRM } from "@/lib/crm";
import { consentStats } from "@/lib/consent/store";
import { flowCatalog } from "@/lib/marketing/flows";
import { marketingProvider } from "@/lib/marketing/provider";
import { salesBySource } from "@/lib/analytics/sales";
import { segments as rules } from "@/content/settings";
import { kv } from "@/lib/store";
import { formatPrice } from "@/lib/format";
import { When } from "@/components/admin/Status";
import { ActionButton } from "@/components/admin/ActionButton";
import { atelierHref, atelierApi } from "@/lib/admin/path";
import Link from "@/components/ui/Link";
import { categorieActivite, CATEGORIES, compterParCategorie, estCategorie, filtrerClientes, LIBELLE_CATEGORIE, type CategorieActivite } from "@/lib/admin/clientes";

export const dynamic = "force-dynamic";

const AFFICHEES = 200;

/**
 * Clientes de l'Atelier : chercher une personne, la retrouver par catégorie d'activité (nouvelle,
 * régulière, fidèle, inactive) ou par segment du CRM (clientes, prospects, abonnées, nouvelles
 * inscrites, désinscrites), ouvrir sa fiche ; consentements, ventes par source, e-mails automatiques
 * et registre RGPD. Une fiche par adresse e-mail : comptes, commandes, inscrites à la lettre et
 * rendez-vous réunis (lib/crm).
 */
export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; categorie?: string | string[]; segment?: string | string[] }> }) {
  const sp = await searchParams;
  // une seule valeur texte (?q=a&q=b donne un tableau)
  const q = (typeof sp.q === "string" ? sp.q : "").slice(0, 80);
  const categorie: CategorieActivite | "toutes" = estCategorie(sp.categorie) ? sp.categorie : "toutes";
  const segment: SegmentCRM | null = estSegmentCRM(sp.segment) ? sp.segment : null;
  const [customers, consent, sources, sent, rgpd] = await Promise.all([
    listerContacts(),
    consentStats(),
    salesBySource(90),
    kv.list<{ to: string; subject: string; flow: string; date: string; provider: string }>("marketing:sent", 12),
    kv.list<{ kind: string; at: string }>("rgpd:requests", 10),
  ]);
  const maintenant = new Date();
  const cherchees = filtrerClientes(customers, { q }, maintenant);
  const parSegment = segment ? cherchees.filter((c) => c.segments.includes(segment)) : cherchees;
  const counts = compterParCategorie(parSegment, maintenant);
  const countsSegments = compterParSegment(cherchees);
  const shown = filtrerClientes(parSegment, { categorie }, maintenant);
  const totalSources = sources.reduce((s, r) => s + r.revenue, 0);
  const lien = (c: CategorieActivite | "toutes", s: SegmentCRM | null = segment) => {
    const p = new URLSearchParams({ ...(q ? { q } : {}), ...(s ? { segment: s } : {}), ...(c !== "toutes" ? { categorie: c } : {}) }).toString();
    return atelierHref(`/clientes${p ? `?${p}` : ""}`);
  };
  const filtre = Boolean(q || categorie !== "toutes" || segment);

  return (
    <div className="admin-page stack-l">
      <header className="admin-page__head">
        <h1 className="t-h1">Clientes</h1>
        <p className="t-lead">Chaque cliente et chaque inscrite à la lettre, ses commandes et vos notes{customersMode === "supabase" ? "" : " (mode démonstration)"}.</p>
      </header>

      <section className="panel stack-m" aria-labelledby="customers-title">
        <h2 id="customers-title" className="t-h3">
          {filtre ? `Clientes trouvées (${shown.length})` : `Toutes les clientes (${customers.length})`}
        </h2>
        {/* après une recherche, la page s'ouvre sur les résultats (parcours UX du 23/11) */}
        <form className="commandes-filtres commandes-filtres--deux" role="search" method="get" action={`${atelierHref("/clientes")}#resultats`}>
          <div className="field">
            <label className="field__label" htmlFor="clientes-q">
              Chercher une cliente
            </label>
            <input id="clientes-q" name="q" type="search" className="field__input" defaultValue={q} placeholder="Prénom, nom ou adresse" autoComplete="off" />
          </div>
          {categorie !== "toutes" ? <input type="hidden" name="categorie" value={categorie} /> : null}
          {segment ? <input type="hidden" name="segment" value={segment} /> : null}
          <button type="submit" className="btn btn--outline">
            Chercher
          </button>
        </form>
        <p className="t-label" aria-hidden="true">
          Lettre
        </p>
        <nav className="produits__filtres" aria-label="Lettre et commandes">
          <Link href={lien(categorie, null)} className="chip" aria-current={!segment ? "true" : undefined}>
            Tout le monde ({cherchees.length})
          </Link>
          {SEGMENTS_CRM.map((s) => (
            <Link key={s.id} href={lien(categorie, s.id)} className="chip" aria-current={segment === s.id ? "true" : undefined}>
              {s.label} ({countsSegments[s.id]})
            </Link>
          ))}
        </nav>
        <p className="t-label" aria-hidden="true">
          Achats
        </p>
        <nav className="produits__filtres" aria-label="Catégories de clientes">
          <Link href={lien("toutes")} className="chip" aria-current={categorie === "toutes" ? "true" : undefined}>
            Toutes ({parSegment.length})
          </Link>
          {CATEGORIES.map((c) => (
            <Link key={c.id} href={lien(c.id)} className="chip" aria-current={categorie === c.id ? "true" : undefined}>
              {c.label} ({counts[c.id]})
            </Link>
          ))}
        </nav>
        <details className="replie">
          <summary className="t-label">Ce que veut dire chaque filtre</summary>
          <ul className="stack-s">
            {[...SEGMENTS_CRM, ...CATEGORIES].map((x) => (
              <li key={x.id} className="t-note t-left">
                {x.label} : {x.regle}.
              </li>
            ))}
            <li className="t-note t-left">
              VIP : à partir de {formatPrice(rules.vipMinSpent)} d’achats ou {rules.vipMinOrders} commandes.
            </li>
          </ul>
        </details>
        {filtre ? (
          <p className="t-note">
            <Link href={atelierHref("/clientes")} className="text-link">
              Effacer la recherche et les filtres
            </Link>
          </p>
        ) : null}
        {!shown.length ? (
          <p id="resultats" className="t-body ancre-resultats">{customers.length ? "Aucune cliente ne correspond. Essayez un autre mot ou une autre catégorie." : "Aucune cliente pour l’instant."}</p>
        ) : (
          <div id="resultats" className="table-scroll ancre-resultats">
            <table className="table table--clientes" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">Cliente</th>
                  <th scope="col" role="columnheader">Catégorie</th>
                  <th scope="col" role="columnheader" className="table__nombre">Commandes</th>
                  <th scope="col" role="columnheader" className="table__nombre">Montant</th>
                  <th scope="col" role="columnheader">Dernière commande</th>
                  <th scope="col" role="columnheader">Lettre</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {shown.slice(0, AFFICHEES).map((c) => (
                  <tr role="row" key={c.id}>
                    <th scope="row" role="rowheader">
                      <Link href={atelierHref(`/clientes/${encodeURIComponent(c.id)}`)} className="text-link">
                        {[c.firstName, c.lastName].filter(Boolean).join(" ") || "Nom inconnu"}
                      </Link>
                      <br />
                      <span className="t-note table__mail">{c.email.split("@")[0]}<wbr />@{c.email.split("@").slice(1).join("@")}</span>
                    </th>
                    <td role="cell" data-titre="Catégorie">
                      <span className="status status--info">{LIBELLE_CATEGORIE[categorieActivite(c, maintenant)]}</span>
                      {c.segment === "vip" ? <> <span className="status status--done">VIP</span></> : null}
                      {c.cercleMember ? <span className="t-note table__detail">Membre du Cercle</span> : null}
                    </td>
                    <td role="cell" className="table__nombre" data-titre="Commandes">{c.ordersCount}</td>
                    <td role="cell" className="table__nombre" data-titre="Montant">{formatPrice(c.totalSpent)}</td>
                    <td role="cell" className="table__date" data-titre="Dernière commande">{c.lastOrderAt ? <When iso={c.lastOrderAt} /> : "Aucune"}</td>
                    <td role="cell" data-titre="Lettre">{libelleLettre(c.lettre)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {shown.length > AFFICHEES ? <p className="t-note">Les {AFFICHEES} premières sont affichées : affinez la recherche pour trouver les autres.</p> : null}
      </section>

      <dl className="kpis">
        <div>
          <dt className="t-label">Consentements</dt>
          <dd className="kpis__value kpis__value--small">{consent.total} choix</dd>
          <dd className="t-note">
            Audience {consent.analytics} % · Personnalisation {consent.personalization} % · Publicité {consent.advertising} %
          </dd>
        </div>
      </dl>

      <section className="panel" aria-labelledby="sources-title">
        <h2 id="sources-title" className="t-h3">Ventes par source · 90 jours</h2>
        <p className="t-note">D’où vient chaque commande.</p>
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="sources-title">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col" className="table__nombre">Commandes</th>
                <th scope="col" className="table__nombre">Chiffre d’affaires</th>
                <th scope="col" className="table__nombre">Part</th>
                <th scope="col" className="table__nombre">Panier moyen</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((r) => (
                <tr key={r.source}>
                  <th scope="row">{r.label}</th>
                  <td className="table__nombre">{r.orders}</td>
                  <td className="table__nombre">{formatPrice(r.revenue)}</td>
                  <td className="table__nombre">{totalSources ? Math.round((r.revenue / totalSources) * 100) : 0} %</td>
                  <td className="table__nombre">{formatPrice(Math.round(r.revenue / Math.max(1, r.orders)))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel" aria-labelledby="flows-title">
        <h2 id="flows-title" className="t-h3">E-mails automatiques</h2>
        <p className="t-note">
          Envoi par {marketingProvider === "brevo" ? "Brevo" : marketingProvider === "klaviyo" ? "Klaviyo et le site" : "le site"}.
        </p>
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="flows-title">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Scénario</th>
                <th scope="col">Déclencheur</th>
                <th scope="col">Condition</th>
              </tr>
            </thead>
            <tbody>
              {flowCatalog.map((f) => (
                <tr key={f.id}>
                  <th scope="row">{f.label}</th>
                  <td>{f.trigger}</td>
                  <td>{f.condition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ActionButton endpoint={atelierApi("/flows")} label="Lancer les envois du jour" busyLabel="Envois…" />
        {sent.length ? (
          <ul className="stack">
            {sent.map((m, i) => (
              <li key={i} className="t-note">
                <When iso={m.date} /> · « {m.subject} » pour {m.to} ({m.flow})
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="panel" aria-labelledby="rgpd-title">
        <h2 id="rgpd-title" className="t-h3">Demandes RGPD</h2>
        <p className="t-note">Les clientes téléchargent et suppriment elles-mêmes leurs données depuis leur compte. Registre sans donnée personnelle.</p>
        {rgpd.length ? (
          <ul className="stack">
            {rgpd.map((r, i) => (
              <li key={i} className="t-note">
                <When iso={r.at} /> · {r.kind}
              </li>
            ))}
          </ul>
        ) : (
          <p className="t-note">Aucune demande enregistrée.</p>
        )}
      </section>
    </div>
  );
}
