import { Icon, isIconName } from "@/components/ui/Icon";
import { FriseApparition } from "./FriseApparition";
import s from "./frise.module.css";

/**
 * Les cinq étapes de confection, à comprendre en quelques secondes (cahier de la créatrice du
 * 23/11) : numérotées de 01 à 05, chacune avec sa petite icône au trait, son nom, sa phrase et son
 * texte, mot pour mot (textes officiels, data-officiel). Les étapes l'une sous l'autre, une ligne
 * fine descend le long des numéros ; sur ordinateur, le nom à gauche, la phrase et le texte à droite.
 * Les icônes seules, sans les photographies (demande du 07/12 : l'un ou l'autre, pas les deux).
 * Apparition douce au défilement, sur cette page seulement (FriseApparition) ; rien ne bouge en
 * animations apaisées. Textes : content/site/<langue>/sur-commande.json (etapes.frise).
 */
export interface EtapeFrise {
  numero: string;
  icon?: string;
  nom: string;
  titre: string;
  texte: string;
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
              {isIconName(e.icon) ? <Icon name={e.icon} className={`icone icone--l ${s.icone}`} /> : <span className={s.icone} />}
              <span className={s.trait} />
            </div>
            <div className={s.texte} data-officiel={officiel ? "" : undefined}>
              <p className={`t-label ${s.nom}`}>{e.nom}</p>
              <h3 className="t-h4">{e.titre}</h3>
              <p className="t-note t-left">{e.texte}</p>
            </div>
          </li>
        ))}
      </ol>
      <FriseApparition id={id} />
    </>
  );
}

