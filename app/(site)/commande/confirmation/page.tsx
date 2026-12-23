import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import { pageMetadata } from "@/lib/seo/metadata";
import { Section } from "@/components/ui/Section";
import { Envelope } from "@/components/signature/Envelope";
import { verify } from "@/lib/auth/session";
import { getOrder } from "@/lib/commerce/orders";
import { catalogueTranslations } from "@/lib/commerce";
import { commandeEnLangue } from "@/lib/commerce/langue";
import { pieceTitle } from "@/lib/commerce/translations";
import { formatPrice } from "@/lib/format";
import { getDoc } from "@/lib/edition/read";
import { envoiBranche } from "@/lib/email/send";
import { getLocale } from "@/lib/i18n/server";
import { delaiText, fill, type CatalogueTexts, type CommerceTexts } from "@/lib/commerce/texts";
import { timelineOf } from "@/lib/store/order-stages";
import { OrderStages, type SuiviTexts } from "@/components/commerce/OrderStages";
import { PurchaseTracker } from "@/components/analytics/PurchaseTracker";
import { AtelierNote, type CoulissesTexts } from "@/components/ui/AtelierNote";
import { certificatesOfOrder } from "@/lib/certificates";
import { orderAccessToken, orderLink } from "@/lib/commerce/order-access";
import { confirmerRetour } from "@/lib/paiement/suivi";
import { RelirePanier, ViderPanier } from "@/components/commerce/ViderPanier";
import { OrderTotals } from "@/components/commerce/OrderTotals";
import { tailleEtCouleur } from "@/lib/commerce/couleurs";

export async function generateMetadata(): Promise<Metadata> {
  const t = (await getDoc<CommerceTexts>("commerce", { plain: true })).confirmation;
  return pageMetadata({ title: t.seo.title, description: t.seo.description, path: "/commande/confirmation", noindex: true });
}
export const dynamic = "force-dynamic";

export default async function ConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<{ n?: string; t?: string; a?: string; s?: string }>;
}) {
  const sp = await searchParams;
  const locale = await getLocale();
  const token = verify<{ n: string }>(sp.t);
  const lue = token && token.n === sp.n ? await getOrder(token.n) : null;
  // retour de la page de paiement Stripe : si le webhook n'est pas encore arrivé, le paiement est
  // vérifié auprès de Stripe (jamais cru sur la seule adresse de retour)
  const order = lue && sp.s ? await confirmerRetour(lue, sp.s).catch(() => lue) : lue;
  const enAttente = order?.status === "pending" && order.payment?.statut === "en-attente";
  const echec = order?.status === "pending" && (order.payment?.statut === "echoue" || order.payment?.statut === "expire");
  // commande payée (ou paiement d'essai) : seule une commande payée a son enveloppe, sa facture et
  // ses remerciements ; un paiement en attente ou refusé le dit, sans rien annoncer de plus
  const paye = Boolean(order && order.status !== "pending");
  const first = order?.name.split(" ")[0];
  // l'e-mail récapitulatif n'est annoncé que s'il part (la Maison attend son nom de domaine)
  const emailPart = envoiBranche();
  const certificates = order ? await certificatesOfOrder(order).catch(() => []) : [];
  // la suite de la commande : frise de la confection, délai et fin prévue, e-mails à chaque étape ;
  // la commande se lit dans la langue de la page (noms des pièces, livraison, remise)
  const [suite, suivi, catalogue, tc, commerce, coulisses, vue, traductions] = await Promise.all([
    order ? timelineOf(order) : null,
    getDoc<SuiviTexts>("suivi-commande"),
    getDoc<CatalogueTexts>("catalogue"),
    getDoc<{ creation: string }>("certificat"),
    getDoc<CommerceTexts>("commerce"),
    getDoc<CoulissesTexts>("coulisses"),
    order ? commandeEnLangue(order, locale) : null,
    certificates.length ? catalogueTranslations(locale) : null,
  ]);
  const t = commerce.confirmation;

  return (
    <>
      <Section theme="paper" className="confirmation">
        {/* retour de la page de Stripe, paiement réussi ou en cours de validation : le panier se vide ;
            paiement enregistré directement : le panier, déjà vidé par le serveur, est relu */}
        {sp.s && order && !echec ? <ViderPanier /> : order ? <RelirePanier /> : null}
        {paye && order ? (
          <PurchaseTracker
            number={order.number}
            value={order.total}
            items={order.lines.length}
          />
        ) : null}
        <div className="container-prose confirmation__inner">
          {!order || paye ? (
            <Envelope
              greeting={first ? fill(t.salutationPrenom, { prenom: first }) : t.salutation}
              note={t.mot}
              signature={t.signature}
              reference={order ? fill(t.reference, { commande: order.number }) : undefined}
            />
          ) : null}
          <div className="confirmation__details stack-m">
            <h1 className="t-h2 t-center">
              {enAttente ? t.attente.titre : echec ? t.nonAbouti.titre : first ? fill(t.titrePrenom, { prenom: first }) : t.titre}
            </h1>
            <p className="t-body t-center" role={enAttente ? "status" : undefined}>
              {!order ? (emailPart ? t.texte : t.texteSansEmail) : enAttente ? fill(t.attente.texte, { commande: order.number, email: order.email }) : echec ? fill(t.nonAbouti.texte, { commande: order.number }) : fill(emailPart ? t.texteCommande : t.texteCommandeSansEmail, { commande: order.number, email: order.email })}
            </p>
            {echec ? (
              <p className="notice t-body" role="status">
                {t.echec}{" "}
                <Link href="/commande" className="link">
                  {commerce.commande.page.titre}
                </Link>
              </p>
            ) : null}
            {vue && !echec ? (
              <div className="notice stack">
                <p className="t-label">{suivi.statuts[vue.status]}</p>
                <ul className="stack">
                  {vue.lines.map((l, i) => (
                    // taille, quantité et prix de la ligne, comme le récapitulatif, l'e-mail et la facture :
                    // les lignes, la remise et la livraison recomposent le total
                    <li key={i} className="confirmation__line">
                      <span className="t-body">{l.title}</span>
                      <span className="t-label t-soft">{fill(commerce.commande.ligne, { taille: tailleEtCouleur(l.size, l.color, catalogue.couleurs), n: l.quantity })}</span>
                      <span className="price">{formatPrice(l.unitPrice * l.quantity, locale)}</span>
                    </li>
                  ))}
                </ul>
                <OrderTotals order={vue} t={commerce} locale={locale} />
                {suite ? (
                  <div className="stack-s">
                    <OrderStages timeline={suite.timeline} t={suivi.frise} delai={suite.timeline.leadTime ? delaiText(catalogue, suite.timeline.leadTime) : null} locale={locale} />
                    <p className="t-note">{suivi.confirmation.suite}</p>
                  </div>
                ) : null}
                {certificates.length ? (
                  <div className="stack-s confirmation__certificates">
                    <p className="t-label">
                      {certificates.length > 1 ? t.certificats : t.certificat}
                    </p>
                    {/* la pièce unique, rendue tangible (14/12) : son numéro de création, donné à la
                        commande et jamais réattribué, en titre ; le certificat en lien dessous */}
                    <ul className="stack-s">
                      {certificates.map((c) => (
                        <li key={c.serial} className="confirmation__creation">
                          {c.creation ? <span className="t-h4 confirmation__numero">{fill(tc.creation, { numero: c.creation })}</span> : null}
                          <Link href={`/certificat/${c.serial}`} className="link">
                            {fill(t.voirCertificat, { piece: pieceTitle(traductions, c.productHandle, c.productTitle) })}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    {certificates.some((c) => c.creation) ? (
                      <p className="t-note t-left">{certificates.length > 1 ? t.numerosUniques : t.numeroUnique}</p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
            <div className="confirmation__actions">
              <Link href={order ? orderLink(order) : "/suivi"} className="btn">
                {t.suivre}
              </Link>
              {paye && order ? (
                <a href={`/api/factures/${encodeURIComponent(order.number)}?t=${encodeURIComponent(orderAccessToken(order))}`} className="link link--quiet">
                  {t.facture}
                </a>
              ) : null}
              <Link href="/boutique" className="link link--quiet">
                {t.continuer}
              </Link>
            </div>
          </div>
        </div>
      </Section>
      <AtelierNote t={coulisses} moment="finitions" theme="ivory" link={false} />
    </>
  );
}
