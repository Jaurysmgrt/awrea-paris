import type { CSSProperties, ReactNode } from "react";
import Link from "@/components/ui/Link";
import { fill } from "@/lib/edition/fill";
import { delaiText, type CatalogueTexts } from "@/lib/commerce/texts";
import { modesDeLivraison } from "@/lib/commerce/delais-livraison";
import type { Product } from "@/lib/commerce/types";
import { delaiDeFamille, type FamilleDelai } from "@/components/home/delais";
import { shop } from "@/content/settings";
import s from "./sur-commande.module.css";

/**
 * Les durées, juste sous la frise des étapes, en tableau (21/12 : « structure le texte avec pourquoi
 * pas un tableau ou un encadré pour que ce soit clair », version A retenue : un trait fin entre les
 * lignes). Sur ordinateur, les deux colonnes côte à côte, leurs titres, leurs lignes et leurs notes à
 * la même hauteur ; sur téléphone, l'une sous l'autre. Depuis le 14/12, plus de section à part
 * (« Le temps de la création » faisait doublon avec « Le parcours d'une création singulière »).
 * Hors du texte officiel des étapes :
 * - La confection : le délai par famille de pièces, lu dans le catalogue (le délai exact est sur
 *   chaque fiche), et la mise en garde : ce n'est pas le délai total.
 * - L'expédition : la livraison selon le mode, délais lus dans les réglages de la boutique
 *   (content/settings.ts), et l'enveloppe prévue par les conditions générales de vente, avec leur
 *   lien (la note sur l'envoi en une fois et l'e-mail de suivi est retirée le 21/12, version 2).
 * Sans icône (07/12 : les photos ou les icônes, pas les deux). Textes : sur-commande.json (delais).
 */
type Textes = typeof import("@/content/site/fr/sur-commande.json")["delais"];

const FAMILLES: FamilleDelai[] = ["hauts", "robes"];

type Ligne = { id: string; nom: string; delai: string };

/** Une colonne du tableau : son titre, ses lignes, sa note. */
function Duree({ id, titre, lignes, livraison, children }: { id: "confection" | "expedition"; titre: string; lignes: Ligne[]; livraison?: boolean; children: ReactNode }) {
  return (
    <div className={s.duree} data-duree={id}>
      <h3 className={`t-h4 ${s.titre}`}>{titre}</h3>
      <dl className={s.valeurs} data-livraison={livraison ? "" : undefined}>
        {lignes.map((l) => (
          <div key={l.id} className={s.valeur}>
            <dt className="t-body">{l.nom}</dt>
            <dd className="t-body">{l.delai}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  );
}

export function Delais({ t, catalogue, pieces }: { t: Textes; catalogue: CatalogueTexts; pieces: Pick<Product, "category" | "leadTime">[] }) {
  const confection = FAMILLES.map((g) => ({ id: g, nom: t.groupes[g], delai: fill(t.valeur, { delai: delaiText(catalogue, delaiDeFamille(pieces, g)) }) }));
  const livraison = modesDeLivraison(shop.shippingRates, t.livraison.modes as Record<string, string>, t.livraison.delai).map((m) => ({ id: m.id, nom: m.nom, delai: m.delai }));
  // autant de rangées des deux côtés : les notes tombent à la même hauteur
  const rangs = Math.max(confection.length, livraison.length);
  return (
    <div className={s.delais} style={{ "--rangs": rangs, "--lignes": rangs + 2 } as CSSProperties}>
      <Duree id="confection" titre={t.confection.titre} lignes={confection}>
        <p className={`t-note t-left ${s.note}`}>{t.confection.note}</p>
      </Duree>
      <Duree id="expedition" titre={t.livraison.titre} lignes={livraison} livraison>
        <p className={`t-note t-left ${s.note}`}>
          {t.fin.avant}
          <Link href={t.fin.lien.href} className="text-link">
            {t.fin.lien.label}
          </Link>
          {t.fin.apres}
        </p>
      </Duree>
    </div>
  );
}
