import type { ReactNode } from "react";
import type { Image } from "@/lib/commerce/types";
import { Media } from "@/components/ui/Media";
import s from "./frise.module.css";

/**
 * Les cinq étapes de confection (cahier de la créatrice du 23/11, refonte du 07/12 : « revoit le design
 * de la page carrément », « rajoute des photos pour éviter que ça fasse trop texte ») : une chronologie
 * verticale en images, comme les pages d'un magazine. Chaque étape a sa photographie de l'atelier en
 * noir et blanc et, à côté, son numéro, son nom, sa phrase et son texte, mot pour mot (textes
 * officiels, data-officiel). Sur ordinateur, la photo passe d'un côté à l'autre d'une étape à la
 * suivante ; sur téléphone, la photo puis le texte. Les photos seules, sans les icônes (07/12 : l'un ou
 * l'autre, pas les deux). Rien ne bouge au défilement. Textes et photos :
 * content/site/<langue>/sur-commande.json (etapes.frise).
 * `apres` range sous le texte officiel d'une étape (repérée par son icône) ce qui la complète, hors du
 * texte officiel : les durées de la confection et de l'expédition (demande du 14/12, Delais.tsx).
 */
export interface EtapeFrise {
  numero: string;
  icon?: string;
  nom: string;
  titre: string;
  texte: string;
  image?: Image;
}

export function Frise({ etapes, officiel, apres, id = "frise-etapes", className }: { etapes: EtapeFrise[]; officiel?: boolean; apres?: Partial<Record<string, ReactNode>>; id?: string; className?: string }) {
  return (
    <ol id={id} className={`${s.frise} ${className ?? ""}`}>
      {etapes.map((e) => (
        <li key={e.numero} className={s.etape}>
          {e.image ? (
            <div className={s.photo}>
              <Media image={e.image} ratio="portrait" sizes="(min-width: 64rem) 40vw, 100vw" provisoire={e.image.provisoire} />
            </div>
          ) : null}
          <div className={s.texte}>
            <div className={s.officiel} data-officiel={officiel ? "" : undefined}>
              {/* l'ordre est déjà dit par la liste numérotée : le grand numéro est un repère visuel */}
              <span className={s.numero} aria-hidden="true">
                {e.numero}
              </span>
              <p className={`t-label ${s.nom}`}>{e.nom}</p>
              <h3 className="t-h2">{e.titre}</h3>
              <p className="t-body">{e.texte}</p>
            </div>
            {e.icon ? apres?.[e.icon] : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
