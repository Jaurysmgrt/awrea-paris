/**
 * Factures et avoirs : émis automatiquement au paiement et au remboursement, numérotés sans trou,
 * conservés dix ans ; export comptable par mois (envoyé aussi chaque 1er du mois). Chaque pièce
 * facturée est créée sur demande par des artisans français : la facture le dit, sans numéro
 * d'édition (le numéro de création figure sur le certificat d'authenticité).
 */
import { boutiqueReelle } from "@/lib/config/boutique";
import { listInvoices, type Invoice } from "@/lib/invoices";
import { formatDate, formatMonth, formatPrice } from "@/lib/format";
import { vatFranchise } from "@/lib/commerce/international";
import { atelierApi } from "@/lib/admin/path";

/** pièce comptable : toujours avec les centimes (« 70,00 € »), même pour un compte rond */
const montant = (cents: number) => formatPrice(cents, undefined, { centimes: true });

export const dynamic = "force-dynamic";

/** « 3 factures », « 1 avoir » */
const count = (list: Invoice[], kind: Invoice["kind"]) => {
  const n = list.filter((i) => i.kind === kind).length;
  return `${n} ${kind}${n > 1 ? "s" : ""}`;
};

export default async function FacturesPage() {
  const all = (await listInvoices()).sort((a, b) => b.number.localeCompare(a.number) || b.issuedAt.localeCompare(a.issuedAt));
  const months = [...new Set(all.map((i) => i.issuedAt.slice(0, 7)))].sort().reverse();
  const sum = (list: Invoice[], k: "ht" | "vat" | "ttc") => list.reduce((s, i) => s + (i.kind === "avoir" ? -1 : 1) * i.totals[k], 0);
  return (
    <div className="admin-page stack-l">
      <header className="admin-page__head">
        <h1 className="t-h1">Factures</h1>
        <p className="t-lead">Une facture par paiement, un avoir par remboursement, gardés dix ans.</p>
        {vatFranchise() ? <p className="t-note">Franchise en base de TVA : les factures portent la mention de l’article 293 B du CGI.</p> : null}
      </header>
      {months.length ? (
        months.map((m) => {
          const list = all.filter((i) => i.issuedAt.startsWith(m));
          // franchise en base : ni colonne hors taxes ni colonne de TVA, comme sur la facture (le total
          // sortait de l'écran d'un ordinateur portable, 22/12)
          const tva = list.some((i) => i.regime !== "franchise");
          return (
            <section key={m} className="panel" aria-labelledby={`m-${m}`}>
              <div className="admin-actions">
                <h2 id={`m-${m}`} className="t-h3">
                  {formatMonth(m).replace(/^./, (c) => c.toUpperCase())}
                </h2>
                <a href={atelierApi(`/factures/export?mois=${m}`)} className="btn btn--outline">
                  Export comptable (CSV)
                </a>
              </div>
              <p className="t-note">
                {count(list, "facture")}
                {list.some((i) => i.kind === "avoir") ? `, ${count(list, "avoir")}` : ""}
                {/* franchise en base : ni montant hors taxes ni TVA, seulement ce qui a été encaissé */}
                {tva ? ` · ${montant(sum(list, "ht"))} hors taxes · TVA ${montant(sum(list, "vat"))}` : ""} · {montant(sum(list, "ttc"))} encaissés
              </p>
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Numéro</th>
                      <th scope="col">Date</th>
                      <th scope="col">Commande</th>
                      <th scope="col">Cliente</th>
                      {tva ? (
                        <>
                          <th scope="col" className="table__nombre">Hors taxes</th>
                          <th scope="col" className="table__nombre">TVA</th>
                        </>
                      ) : null}
                      <th scope="col" className="table__nombre">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((i) => (
                      <tr key={i.number}>
                        <th scope="row" className="table__date">
                          <a className="text-link" href={atelierApi(`/factures/${encodeURIComponent(i.orderNumber)}${i.kind === "avoir" ? "?avoir=1" : ""}`)} target="_blank" rel="noopener">
                            {i.number}
                          </a>
                          {i.kind === "avoir" ? (
                            <>
                              <br />
                              <span className="t-note">avoir de {i.refOf}</span>
                            </>
                          ) : null}
                        </th>
                        <td className="table__date">{formatDate(i.issuedAt)}</td>
                        <td>{i.orderNumber}</td>
                        <td>{i.buyer.name}</td>
                        {tva ? (
                          <>
                            <td className="table__nombre">{montant(i.totals.ht)}</td>
                            <td className="table__nombre">{i.regime === "tva" ? montant(i.totals.vat) : i.regime === "export" ? "exonérée" : "non applicable"}</td>
                          </>
                        ) : null}
                        <td className="table__nombre">{montant(i.totals.ttc)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })
      ) : (
        <section className="panel">
          <p className="t-body">Aucune facture pour l’instant : la première sera émise au premier paiement.</p>
          {!boutiqueReelle() ? <p className="t-note t-left">Démonstration : les commandes d’exemple n’ont pas de facture d’avance. Le bouton « Facture » d’une commande la crée.</p> : null}
        </section>
      )}
    </div>
  );
}
