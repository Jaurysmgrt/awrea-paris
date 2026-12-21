import Link from "@/components/ui/Link";
import { fill } from "@/lib/edition/fill";
import { delaiText, type CatalogueTexts } from "@/lib/commerce/texts";
import { modesDeLivraison } from "@/lib/commerce/delais-livraison";
import type { Product } from "@/lib/commerce/types";
import { delaiDeFamille, type FamilleDelai } from "@/components/home/delais";
import { shop } from "@/content/settings";
import s from "./sur-commande.module.css";

/**
 * Les durées, juste sous la frise des étapes, côte à côte sur ordinateur (21/12 : la frise
 * chronologique ; depuis le 14/12, plus de section à part, « Le temps de la création » faisait
 * doublon avec « Le parcours d'une création singulière »). Hors du texte officiel des étapes :
 * - La confection : le délai par famille de pièces, lu dans le catalogue (le délai exact est sur
 *   chaque fiche), et la mise en garde : ce n'est pas le délai total.
 * - L'expédition : la livraison selon le mode, délais lus dans les réglages de la boutique
 *   (content/settings.ts), puis ce qui est sûr (une commande part en une seule fois, l'e-mail de
 *   suivi) et l'enveloppe prévue par les conditions générales de vente, avec leur lien.
 * Sans icône (07/12 : les photos ou les icônes, pas les deux). Textes : sur-commande.json (delais).
 */
type Textes = typeof import("@/content/site/fr/sur-commande.json")["delais"];

const FAMILLES: FamilleDelai[] = ["hauts", "robes"];

export function DureeConfection({ t, catalogue, pieces }: { t: Textes; catalogue: CatalogueTexts; pieces: Pick<Product, "category" | "leadTime">[] }) {
  return (
    <div className={s.duree} data-duree="confection">
      <p className="t-label">{t.confection.titre}</p>
      <dl className={s.valeurs}>
        {FAMILLES.map((g) => (
          <div key={g} className={s.valeur}>
            <dt className="t-body">{t.groupes[g]}</dt>
            <dd className="t-body">{fill(t.valeur, { delai: delaiText(catalogue, delaiDeFamille(pieces, g)) })}</dd>
          </div>
        ))}
      </dl>
      <p className="t-note t-left">{t.confection.note}</p>
    </div>
  );
}

export function DureeExpedition({ t }: { t: Textes }) {
  const modes = modesDeLivraison(shop.shippingRates, t.livraison.modes as Record<string, string>, t.livraison.delai);
  return (
    <div className={s.duree} data-duree="expedition">
      <p className="t-label">{t.livraison.titre}</p>
      <dl className={s.valeurs} data-livraison>
        {modes.map((m) => (
          <div key={m.id} className={s.valeur}>
            <dt className="t-body">{m.nom}</dt>
            <dd className="t-body">{m.delai}</dd>
          </div>
        ))}
      </dl>
      <p className="t-note t-left">{t.expedition.texte}</p>
      <p className="t-note t-left">
        {t.fin.avant}
        <Link href={t.fin.lien.href} className="text-link">
          {t.fin.lien.label}
        </Link>
        {t.fin.apres}
      </p>
    </div>
  );
}
