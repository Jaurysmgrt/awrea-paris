import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import { pageMetadata } from "@/lib/seo/metadata";
import { Section } from "@/components/ui/Section";
import { Envelope } from "@/components/signature/Envelope";
import { verify } from "@/lib/auth/session";
import { getOrder } from "@/lib/commerce/orders";
import { catalogueTranslations, getProductsByHandles } from "@/lib/commerce";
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
import { imagesCouleur, tailleEtCouleur } from "@/lib/commerce/couleurs";
import { Media } from "@/components/ui/Media";

export async function generateMetadata(): Promise<Metadata> {
  const t = (await getDoc<CommerceTexts>("commerce", { plain: true })).confirmation;
  return pageMetadata({ title: t.seo.title, description: t.seo.description, path: "/commande/confirmation", noindex: true });
}
export const dynamic = "force-dynamic";

const PHOTO = { sizes: "(min-width: 64rem) 30rem, (min-width: 48rem) 40rem, 100vw" } as const;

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
  const [suite, suivi, catalogue, tc, commerce, coulisses, vue, traductions, pieces] = await Promise.all([
    order ? timelineOf(order) : null,
    getDoc<SuiviTexts>("suivi-commande"),
    getDoc<CatalogueTexts>("catalogue"),
    getDoc<{ creation: string }>("certificat"),
    getDoc<CommerceTexts>("commerce"),
    getDoc<CoulissesTexts>("coulisses"),
    order ? commandeEnLangue(order, locale) : null,
    certificates.length ? catalogueTranslations(locale) : null,
    order ? getProductsByHandles([...new Set(order.lines.map((l) => l.handle))], { includeUpcoming: true, locale }).catch(() => []) : [],
  ]);
  const t = commerce.confirmation;
  const titre = enAttente ? t.attente.titre : echec ? t.nonAbouti.titre : first ? fill(t.titrePrenom, { prenom: first }) : t.titre;
  const confirmee = !order || paye;
  // le numéro reste d'un seul tenant : « AW-1051 » ne se coupe pas en fin de ligne
  const [avant, apres] = t.confirmeeNumero.split("{commande}");
  const message = !order
    ? emailPart ? t.recapitulatif : null
    : fill(enAttente ? t.attente.texte : echec ? t.nonAbouti.texte : emailPart ? t.recapitulatifA : t.numeroAGarder, { commande: order.number, email: order.email });
  // la photo de chaque pièce commandée, dans sa couleur ; une pièce retirée du catalogue n'en a plus
  const photos = (vue?.lines ?? []).flatMap((l) => {
    const p = pieces.find((x) => x.handle === l.handle);
    const image = p ? imagesCouleur(p, l.color)[0] : undefined;
    return image ? [{ cle: `${l.handle}-${l.color ?? ""}`, image }] : [];
  });
  const vues = photos.filter((p, i) => photos.findIndex((q) => q.cle === p.cle) === i);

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
        <div className={confirmee ? "container confirmation__accueil" : "container-prose confirmation__accueil confirmation__accueil--seul"}>
          {/* la carte de remerciement porte le titre de la page ; un paiement en attente ou refusé n'en a pas */}
          {confirmee ? <Envelope titre={titre} mot={t.mot} signature={t.signature} /> : null}
          <div className="confirmation__message">
            {confirmee ? (
              <h2 className="t-h3">
                {order ? (
                  <>
                    {avant}
                    <span className="confirmation__commande">{order.number}</span>
                    {apres}
                  </>
                ) : (
                  t.confirmee
                )}
              </h2>
            ) : (
              <h1 className="t-h2">{titre}</h1>
            )}
            {message ? (
              <p className="t-body t-center" role={enAttente || echec ? "status" : undefined}>
                {message}
              </p>
            ) : null}
            <div className="confirmation__actions">
              {echec ? (
                <Link href="/commande" className="btn">
                  {t.reprendre}
                </Link>
              ) : (
                <Link href={order ? orderLink(order) : "/suivi"} className="btn">
                  {t.suivre}
                </Link>
              )}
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
        {vue && !echec ? (
          <div className="container confirmation__details" data-photo={vues.length ? "" : undefined}>
            {vues.length ? (
              <div className="confirmation__photos" data-nombre={Math.min(vues.length, 2)}>
                {vues.map((p) => (
                  <Media key={p.cle} image={p.image} sizes={PHOTO.sizes} />
                ))}
              </div>
            ) : null}
            <div className="confirmation__recap">
              <section className="stack-s" aria-labelledby="commande">
                <h2 id="commande" className="t-h3">
                  {vue.lines.reduce((n, l) => n + l.quantity, 0) > 1 ? t.titrePieces : t.titrePiece}
                </h2>
                <ul className="stack-s">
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
              </section>
              {suite ? (
                <section className="stack-s" aria-labelledby="suite">
                  <h2 id="suite" className="t-h3">
                    {t.titreSuite}
                  </h2>
                  <OrderStages colonne timeline={suite.timeline} t={suivi.frise} delai={suite.timeline.leadTime ? delaiText(catalogue, suite.timeline.leadTime) : null} locale={locale} />
                  <p className="t-note">{suivi.confirmation.suite}</p>
                </section>
              ) : null}
            </div>
          </div>
        ) : null}
      </Section>
      {certificates.length && !echec ? (
        // la pièce unique, rendue tangible (14/12) : son numéro de création, donné à la commande et
        // jamais réattribué, en grand ; le certificat en lien dessous. Au moment du soir (23/12).
        <Section theme="ink" className="section" labelledBy="certificats">
          <div className="container-prose confirmation__certificates">
            <h2 id="certificats" className="t-h4 t-center">
              {certificates.length > 1 ? t.certificats : t.certificat}
            </h2>
            <ul className="confirmation__creations">
              {certificates.map((c) => (
                <li key={c.serial} className="confirmation__creation">
                  {c.creation ? <span className="t-h2 confirmation__numero">{fill(tc.creation, { numero: c.creation })}</span> : null}
                  <Link href={`/certificat/${c.serial}`} className="link">
                    {fill(t.voirCertificat, { piece: pieceTitle(traductions, c.productHandle, c.productTitle) })}
                  </Link>
                </li>
              ))}
            </ul>
            {certificates.some((c) => c.creation) ? <p className="t-body t-center">{certificates.length > 1 ? t.numerosUniques : t.numeroUnique}</p> : null}
          </div>
        </Section>
      ) : null}
      <AtelierNote t={coulisses} moment="finitions" theme="ivory" link={false} />
    </>
  );
}
