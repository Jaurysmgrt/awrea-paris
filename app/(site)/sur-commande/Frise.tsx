import type { Image } from "@/lib/commerce/types";
import { Media } from "@/components/ui/Media";
import s from "./frise.module.css";

/**
 * Les cinq étapes de confection en frise chronologique (cahier de la créatrice du 23/11, refonte du
 * 07/12 : « rajoute des photos pour éviter que ça fasse trop texte » ; 21/12 : « refait une frise
 * chronologique »). Sur ordinateur, les cinq étapes côte à côte, dans l'ordre : leurs photographies de
 * l'atelier en une rangée, puis une ligne fine qui court d'une étape à l'autre, un point à chacune,
 * et dessous le nom de l'étape en petit titre et son texte. La grande phrase de chaque étape (« L'art
 * du geste. ») n'est plus montrée depuis le 21/12 (« trop chargé, ça manque d'un côté épuré », version
 * 2 retenue) : elle reste dans le document, mot pour mot. Le texte se lit au fer à gauche, sans mot
 * coupé, la colonne étant trop étroite pour la justification. Sur téléphone et tablette, la ligne
 * descend le long des étapes, un point devant chaque nom. Ni numéro ni icône (l'ordre est celui de la
 * liste, dit aux lecteurs d'écran). Mots officiels, mot pour mot (data-officiel). Rien ne bouge au
 * défilement. Textes et photos : content/site/<langue>/sur-commande.json (etapes.frise). Les
 * délais de la confection et de l'expédition suivent la frise (Delais.tsx, page.tsx).
 */
export interface EtapeFrise {
  numero: string;
  icon?: string;
  nom: string;
  /** la grande phrase de l'étape : gardée dans le document, plus montrée depuis le 21/12 */
  titre: string;
  texte: string;
  image?: Image;
}

export function Frise({ etapes, officiel, id = "frise-etapes", className }: { etapes: EtapeFrise[]; officiel?: boolean; id?: string; className?: string }) {
  return (
    <ol id={id} className={`${s.frise} ${className ?? ""}`}>
      {etapes.map((e) => (
        <li key={e.numero} className={s.etape}>
          {/* la ligne de la frise et le point de l'étape */}
          <span className={s.repere} aria-hidden="true" />
          <div className={s.officiel} data-officiel={officiel ? "" : undefined}>
            <h3 className={s.nom}>{e.nom}</h3>
            <p className={`t-body t-left ${s.texte}`}>{e.texte}</p>
          </div>
          {e.image ? (
            <div className={s.photo}>
              <Media image={e.image} ratio="look" sizes="(min-width: 64rem) 20vw, 100vw" />
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
