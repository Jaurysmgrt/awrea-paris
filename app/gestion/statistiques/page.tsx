import { ChoixPeriode } from "@/components/admin/ChoixPeriode";
import { ClassementPieces } from "@/components/admin/ClassementPieces";
import { CourbeVisites } from "@/components/admin/CourbeVisites";
import { agesDesClientes } from "@/lib/admin/clientes";
import { evolution, isSale, topSold } from "@/lib/admin/dashboard";
import { statistiques } from "@/lib/agents/analytics";
import { PROVENANCE_LABELS } from "@/lib/analytics/mesure";
import { DEBUT_COMPTAGE, dateDe, plageDe } from "@/lib/analytics/periodes";
import { parisDay } from "@/lib/appointments";
import { getAllProducts } from "@/lib/commerce";
import { getOrdersWithSource } from "@/lib/commerce/orders";
import { comptesPourCRM } from "@/lib/customers";
import { withStages } from "@/lib/store/order-stages";
import { formatPrice } from "@/lib/format";
import { imageAt } from "@/lib/media";

/**
 * Statistiques (demandes de la créatrice du 23/12 : « des stats avec des courbes, pas sur tout, mais sur
 * le nombre de visites, quelle pièce fonctionne le mieux », puis « regarder les stats sur l'année il y a
 * 2 ans, qu'on ait toujours accès ») : une seule courbe, les visites, puis le classement des pièces et
 * d'où viennent les visites ; par semaine, par mois ou par année (components/admin/ChoixPeriode.tsx).
 * Les visites viennent des compteurs anonymes (lib/agents/analytics.ts), les ventes des vraies commandes. L'âge
 * (« rajoute l'âge dans les stats ») vient des comptes dont la cliente a donné son année de naissance.
 */
export default async function StatistiquesPage({ searchParams }: { searchParams: Promise<{ vue?: string; le?: string }> }) {
  const aujourdhui = parisDay(new Date()).day;
  const plage = plageDe(await searchParams, aujourdhui);
  const [stats, { orders, source }, products, ages] = await Promise.all([
    statistiques(plage).catch(() => null),
    getOrdersWithSource().then(async (r) => ({ ...r, orders: await withStages(r.orders) })),
    getAllProducts().catch(() => []),
    comptesPourCRM().then(
      (comptes) => agesDesClientes(comptes.map((c) => c.anniversaire), new Date()),
      () => null,
    ),
  ]);
  const [debut, fin] = [plage.jours[0], plage.jours.at(-1)!];
  const ventes = orders.filter((o) => {
    const jour = parisDay(new Date(o.createdAt)).day;
    return isSale(o) && jour >= debut && jour <= fin;
  });
  // les commandes sont déjà celles de la plage : topSold ne fait plus que compter les pièces
  const vendues = new Map(topSold(ventes, new Date(0), 0, products.length + ventes.length).map((v) => [v.handle, v.quantity]));

  const enCours = fin > aujourdhui;
  const reference = {
    semaine: `à la semaine d’avant${enCours ? ", au même jour" : ""}`,
    mois: `à ${dateDe(plage.avant[0], { month: "long" })}${enCours ? " à la même date" : ""}`,
    annee: `à ${plage.avant[0].slice(0, 4)}${enCours ? " à la même date" : ""}`,
  }[plage.vue];
  /** « + 12 % par rapport à novembre », seulement quand les deux plages sont comptées */
  const note = (cle: "visites" | "vues" | "paniers") => {
    const change = stats?.avant ? evolution(stats.totaux[cle], stats.avant[cle]) : null;
    return change === null ? null : <dd className="t-note">{`${change >= 0 ? "+" : "−"}${Math.abs(change).toLocaleString("fr-FR")}\u00a0% par rapport ${reference}`}</dd>;
  };

  return (
    <div className="admin-page stack-l">
      <header className="admin-page__head">
        <h1 className="t-h1">Statistiques</h1>
        <p className="t-lead">Qui passe sur le site, et quelles pièces plaisent.</p>
        {source === "demo" ? <p className="t-note">Démonstration : les ventes sont des exemples.</p> : null}
      </header>

      <ChoixPeriode vue={plage.vue} le={fin < aujourdhui ? fin : aujourdhui} aujourdhui={aujourdhui}>
        {stats ? (
          <>
            <dl className="kpis">
              <div>
                <dt className="t-label">Visites</dt>
                <dd className="kpis__value">{stats.totaux.visites.toLocaleString("fr-FR")}</dd>
                {note("visites")}
              </div>
              <div>
                <dt className="t-label">Pièces regardées</dt>
                <dd className="kpis__value">{stats.totaux.vues.toLocaleString("fr-FR")}</dd>
                {note("vues")}
              </div>
              <div>
                <dt className="t-label">Ajouts au panier</dt>
                <dd className="kpis__value">{stats.totaux.paniers.toLocaleString("fr-FR")}</dd>
                {note("paniers")}
              </div>
              <div>
                <dt className="t-label">Commandes</dt>
                <dd className="kpis__value">{ventes.length}</dd>
                <dd className="t-note">{`${formatPrice(ventes.reduce((n, o) => n + o.total, 0))} de ventes`}</dd>
              </div>
            </dl>

            <section className="panel" aria-labelledby="courbe-title">
              <h2 id="courbe-title" className="t-h3">
                {plage.pas === "mois" ? "Visites par mois" : "Visites par jour"}
              </h2>
              <CourbeVisites key={debut + fin} points={stats.courbe} pas={plage.pas} aujourdhui={plage.pas === "jour" && fin === aujourdhui} tableau />
              <p className="t-note">
                {debut <= DEBUT_COMPTAGE ? `Les visites sont comptées depuis le ${dateDe(stats.depuis ?? DEBUT_COMPTAGE, { day: "numeric", month: "long", year: "numeric" })}. ` : ""}
                Tout le monde est compté, sans savoir qui vient. Vos propres visites ne comptent pas depuis un appareil où l’Atelier est ouvert.
              </p>
            </section>

            <section className="panel" aria-labelledby="pieces-title">
              <h2 id="pieces-title" className="t-h3">
                Les pièces qui plaisent
              </h2>
              <ClassementPieces
                pieces={stats.pieces
                  .map((s) => {
                    const photo = products.find((p) => p.handle === s.handle)?.images[0];
                    return { ...s, image: photo ? imageAt(photo.src, 480) : null, vendues: vendues.get(s.handle) ?? 0 };
                  })
                  // une pièce retirée du catalogue ne paraît que dans les périodes où elle a compté
                  .filter((s) => !s.retiree || s.vues + s.paniers + s.vendues > 0)}
              />
            </section>

            <div className="stats-moities">
              <section className="panel" aria-labelledby="provenances-title">
                <h2 id="provenances-title" className="t-h3">
                  D’où viennent les visites
                </h2>
                {stats.provenances.length ? (
                  <ol className="liste-simple">
                    {stats.provenances.map((p) => (
                      <li key={p.provenance} className="liste-simple__ligne">
                        <span className="liste-simple__titre">{PROVENANCE_LABELS[p.provenance]}</span>
                        <span className="liste-simple__montant">{p.visites.toLocaleString("fr-FR")}</span>
                        <span className="barre" aria-hidden="true">
                          <span style={{ transform: `scaleX(${p.visites / stats.provenances[0].visites})` }} />
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="t-note">Instagram, Google, une lettre : la liste se remplit avec les visites.</p>
                )}
              </section>

              <section className="panel" aria-labelledby="ages-title">
                <h2 id="ages-title" className="t-h3">
                  L’âge de vos clientes
                </h2>
                {ages?.connus ? (
                  <>
                    <ul className="liste-simple">
                      {ages.tranches.map((t) => (
                        <li key={t.label} className="liste-simple__ligne">
                          <span className="liste-simple__titre">{t.label}</span>
                          <span className="liste-simple__montant">{t.nombre.toLocaleString("fr-FR")}</span>
                          <span className="barre" aria-hidden="true">
                            <span style={{ transform: `scaleX(${t.nombre / Math.max(...ages.tranches.map((x) => x.nombre))})` }} />
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="t-note">{`${ages.moyen}\u00a0ans en moyenne. Âge connu pour ${ages.connus.toLocaleString("fr-FR")} ${ages.connus > 1 ? "comptes clientes" : "compte cliente"} sur ${ages.total.toLocaleString("fr-FR")}, quelle que soit la période choisie.`}</p>
                  </>
                ) : (
                  <p className="t-note">{ages ? "La liste se remplit quand une cliente donne son année de naissance dans son compte." : "La base clientes n’a pas répondu. Rechargez la page dans un instant."}</p>
                )}
              </section>
            </div>
          </>
        ) : (
          <p className="t-note">Les chiffres n’ont pas pu être lus. Rechargez la page dans un instant.</p>
        )}
      </ChoixPeriode>
    </div>
  );
}
