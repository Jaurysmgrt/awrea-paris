import type { ReactNode } from "react";
import type { Image } from "@/lib/commerce/types";
import { Media } from "@/components/ui/Media";
import s from "./frise.module.css";

/**
 * Les cinq étapes de confection (cahier de la créatrice du 23/11, refonte du 07/12 : « rajoute des
 * photos pour éviter que ça fasse trop texte » ; puis 21/12 : « revoit la page savoir-faire qu'elle
 * fasse moins IA ») : comme les pages d'un carnet d'atelier. Sur ordinateur, chaque étape tient sur
 * une ligne : son nom dans la marge, en petit titre, sa phrase et son texte au milieu, sa
 * photographie de l'atelier à droite, toujours du même côté (plus d'alternance gauche, droite) ;
 * plus de grand numéro (l'ordre est celui de la liste) ni de petit nom en capitales. Sur téléphone,
 * la photo puis le nom, la phrase et le texte. Mots officiels, mot pour mot (data-officiel). Rien ne
 * bouge au défilement. Textes et photos : content/site/<langue>/sur-commande.json (etapes.frise).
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
          <div className={s.officiel} data-officiel={officiel ? "" : undefined}>
            <p className={s.nom}>{e.nom}</p>
            <h3 className={`t-h2 ${s.titre}`}>{e.titre}</h3>
            <p className={`t-body ${s.texte}`}>{e.texte}</p>
          </div>
          {e.icon && apres?.[e.icon] ? <div className={s.apres}>{apres[e.icon]}</div> : null}
          {e.image ? (
            <div className={s.photo}>
              <Media image={e.image} ratio="portrait" sizes="(min-width: 80rem) 30vw, (min-width: 64rem) 40vw, 100vw" />
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
