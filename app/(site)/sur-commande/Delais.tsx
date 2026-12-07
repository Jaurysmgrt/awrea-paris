import Link from "@/components/ui/Link";
import { Icon, isIconName } from "@/components/ui/Icon";
import { fill } from "@/lib/edition/fill";
import { delaiText, type CatalogueTexts } from "@/lib/commerce/texts";
import { modesDeLivraison } from "@/lib/commerce/delais-livraison";
import type { Product } from "@/lib/commerce/types";
import { delaiDeFamille, type FamilleDelai } from "@/components/home/delais";
import { shop } from "@/content/settings";
import s from "./sur-commande.module.css";

/**
 * « Le temps de la création » (cahier de la créatrice du 23/11, refonte du 07/12) : trois temps bien
 * séparés, pour ne jamais laisser croire que le délai de confection est le délai total. Trois lignes à
 * filet fin : à gauche l'icône et le nom du temps, en repère dans sa propre colonne, à droite son
 * contenu (sur téléphone, l'un sous l'autre).
 * 1. La confection : par famille de pièces, lue dans le catalogue (le délai exact est sur chaque fiche).
 * 2. La préparation et l'expédition : aucune durée n'est fixée ; ce qui est sûr est dit (une commande
 *    part en une seule fois, l'e-mail de suivi dès l'expédition).
 * 3. La livraison : selon le mode, délais lus dans les réglages de la boutique (content/settings.ts).
 * Puis l'enveloppe prévue par les conditions générales de vente, avec leur lien.
 */
type Textes = typeof import("@/content/site/fr/sur-commande.json")["delais"];

const FAMILLES: FamilleDelai[] = ["hauts", "robes"];

export function Delais({ t, catalogue, pieces }: { t: Textes; catalogue: CatalogueTexts; pieces: Pick<Product, "category" | "leadTime">[] }) {
  const modes = modesDeLivraison(shop.shippingRates, t.livraison.modes as Record<string, string>, t.livraison.delai);
  const icone = (name: string) => (isIconName(name) ? <Icon name={name} className="icone" /> : null);
  return (
    <>
      <div className={s.temps}>
        <div className={s.ligne}>
          <div className={s.repere}>
            <h3 className="t-label">
              {icone(t.confection.icon)}
              {t.confection.titre}
            </h3>
          </div>
          <div className={s.contenu}>
            <dl className={s.valeurs}>
              {FAMILLES.map((g) => (
                <div key={g} className={s.valeur}>
                  <dt className="t-body">{t.groupes[g]}</dt>
                  <dd className="t-h3">{fill(t.valeur, { delai: delaiText(catalogue, delaiDeFamille(pieces, g)) })}</dd>
                </div>
              ))}
            </dl>
            <p className="t-note t-left">{t.confection.note}</p>
          </div>
        </div>

        <div className={s.ligne}>
          <div className={s.repere}>
            <h3 className="t-label">
              {icone(t.expedition.icon)}
              {t.expedition.titre}
            </h3>
          </div>
          <div className={s.contenu}>
            <p className="t-body">{t.expedition.texte}</p>
          </div>
        </div>

        <div className={s.ligne}>
          <div className={s.repere}>
            <h3 className="t-label">
              {icone(t.livraison.icon)}
              {t.livraison.titre}
            </h3>
          </div>
          <div className={s.contenu}>
            <p className="t-body">{t.livraison.texte}</p>
            <dl className={s.valeurs} data-livraison>
              {modes.map((m) => (
                <div key={m.id} className={s.valeur}>
                  <dt className="t-body">{m.nom}</dt>
                  <dd className="t-body">{m.delai}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
      <p className={`t-note t-left ${s.enTout}`}>
        {t.fin.avant}
        <Link href={t.fin.lien.href} className="text-link">
          {t.fin.lien.label}
        </Link>
        {t.fin.apres}
      </p>
    </>
  );
}
