import { CodesPromo, type LigneCode } from "@/components/admin/CodesPromo";
import { parisDay } from "@/lib/appointments";
import { getAllProducts } from "@/lib/commerce";
import { getOrders } from "@/lib/commerce/orders";
import { JOURS_PRIVILEGE, TAUX_PRIVILEGE } from "@/lib/privilege/regles";
import { bilanCode, conditionsEnMots, etatCode, listerCodes, reductionEnMots, trierCodes } from "@/lib/promo";
import { formatPrice } from "@/lib/format";

/**
 * Codes promo (demande du 28/12 : « un générateur de codes promo, et voir lesquels sont actifs, avec la
 * réduction ») : créer un code, voir ceux qui fonctionnent aujourd'hui, ce qu'ils retirent et ce
 * qu'ils ont donné. Rien ne s'annonce tout seul sur le site : la cliente saisit le code dans son panier.
 */
export default async function PromotionsPage() {
  const maintenant = new Date();
  const aujourdhui = parisDay(maintenant).day;
  const [codes, commandes, produits] = await Promise.all([listerCodes(), getOrders(), getAllProducts()]);
  const lignes: LigneCode[] = trierCodes(
    codes.map((c) => {
      const b = bilanCode(commandes, c.code, maintenant);
      return {
        ...c,
        etat: etatCode(c, aujourdhui, b.commandes),
        reduction: reductionEnMots(c),
        conditions: conditionsEnMots(c, aujourdhui),
        // une page de paiement ouverte ou abandonnée empêche aussi la suppression : le serveur le dira
        servi: b.commandes > 0,
        bilan: b.commandes ? `${b.commandes} commande${b.commandes > 1 ? "s" : ""}, ${formatPrice(b.ventes)} de ventes, ${formatPrice(b.remises)} de réduction` : "Pas encore utilisé",
      };
    }),
  );
  const actifs = lignes.filter((l) => l.etat === "actif").length;
  const pieces = produits.map((p) => ({ titre: p.title, prix: p.price })).sort((a, b) => a.prix - b.prix);

  return (
    <div className="admin-page stack-l">
      <header className="admin-page__head">
        <h1 className="t-h1">Codes promo</h1>
        <p className="t-lead">{actifs ? `${actifs} code${actifs > 1 ? "s fonctionnent" : " fonctionne"} en ce moment.` : "Aucun code ne fonctionne en ce moment."} La cliente saisit le sien dans son panier.</p>
      </header>
      <CodesPromo codes={lignes} pieces={pieces} aujourdhui={aujourdhui} />
      <section className="panel" aria-labelledby="promo-auto">
        <h2 id="promo-auto" className="t-h3">
          Réduction automatique
        </h2>
        <p className="t-body t-left">{`Le privilège de bienvenue retire ${TAUX_PRIVILEGE}\u00a0% de la pièce la plus chère, pour une première commande, dans les ${JOURS_PRIVILEGE}\u00a0jours qui suivent l’inscription à la lettre. Il n’a pas besoin de code et ne s’ajoute jamais à un code.`}</p>
      </section>
    </div>
  );
}
