import type { CSSProperties } from "react";
import type { Image } from "@/lib/commerce/types";
import { Media } from "@/components/ui/Media";
import { Icon, isIconName } from "@/components/ui/Icon";
import { ProvisionalNote } from "@/components/commerce/ProvisionalNote";
import { FriseApparition } from "./FriseApparition";
import s from "./frise.module.css";

/**
 * Les cinq étapes de confection, à comprendre en quelques secondes (cahier de la créatrice du
 * 23/11 ; refonte du 29/11 : la frise de haut en bas sur tous les écrans, comme sur le téléphone).
 * Chaque étape : à gauche son numéro (01 à 05, la seule série numérotée de la page), son icône au
 * trait et la ligne fine qui descend jusqu'à l'étape suivante ; puis son nom en capitales, sa phrase
 * en Fraunces italique et son texte, mot pour mot (textes officiels, data-officiel) ; et sa
 * photographie, droite, à ses proportions : à droite du texte sur ordinateur, dessous sur téléphone
 * et tablette. Une seule mention « visuels provisoires » pour toute la frise, si besoin.
 * Apparition douce au défilement, sur cette page seulement (FriseApparition) ; rien ne bouge en
 * animations apaisées. Textes : content/site/<langue>/sur-commande.json (etapes.frise).
 */
export interface EtapeFrise {
  numero: string;
  icon?: string;
  nom: string;
  titre: string;
  texte: string;
  image: Image;
}

export function Frise({ etapes, officiel, id = "frise-etapes", className }: { etapes: EtapeFrise[]; officiel?: boolean; id?: string; className?: string }) {
  return (
    <>
      <ol id={id} className={`${s.frise} ${className ?? ""}`}>
        {etapes.map((e) => (
          <li key={e.numero} className={s.etape}>
            {/* le repère : le numéro, l'icône et la ligne qui mène à l'étape suivante ; l'ordre est
                déjà dit par la liste numérotée */}
            <div className={s.repere} aria-hidden="true">
              <span className={s.numero}>{e.numero}</span>
              {isIconName(e.icon) ? <Icon name={e.icon} className={`icone ${s.icone}`} /> : <span className={s.icone} />}
              <span className={s.trait} />
            </div>
            <div className={s.texte} data-officiel={officiel ? "" : undefined}>
              <p className={`t-label ${s.nom}`}>{e.nom}</p>
              <h3 className="t-h4">{e.titre}</h3>
              <p className="t-note t-left">{e.texte}</p>
            </div>
            <figure className={s.photo} style={{ "--ratio": e.image.width / e.image.height } as CSSProperties}>
              <Media image={e.image} ratio="auto" sizes="(min-width: 64rem) 40vw, 90vw" />
            </figure>
          </li>
        ))}
      </ol>
      <ProvisionalNote groupe={etapes.map((e) => e.image)} className={s.note} />
      <FriseApparition id={id} />
    </>
  );
}
