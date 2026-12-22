import Link from "@/components/ui/Link";
import { Icon, isIconName } from "@/components/ui/Icon";
import s from "./CreeePourVous.module.css";

/**
 * « Créée pour vous » : la pièce faite sur demande, expliquée sur sa fiche, juste sous le bouton
 * d'ajout au panier (cahier de la créatrice du 23/11). Un titre court, une phrase, trois repères
 * (confectionnée une à une, son numéro de création, vérifiée avant son départ : la pièce unique, 14/12),
 * chacun avec sa petite icône (ciseaux, étiquette, coche ; l'horloge pour le délai), au trait un peu
 * plus appuyé que celui de l'en-tête (choix de la créatrice du 20/12, à la place du losange) ; puis le délai de confection de la pièce, dit une seule fois sur la fiche
 * (`data-delai`) et jamais présenté comme le délai total ; enfin un lien discret vers les étapes de
 * la page Savoir-faire (/sur-commande#etapes). Compact : rien n'y est replié, rien n'y est ajouté.
 * Depuis le 22/12, le fond de la fiche passe du blanc au noir à partir d'ici (`data-soir`, Ambiance.tsx).
 * Textes : documents « fiche-piece » (pourVous, surDemande.lien) et « catalogue » (surDemande.fiche).
 */
export interface TextesCreeePourVous {
  titre: string;
  texte: string;
  points: { icon: string; texte: string }[];
}

export function CreeePourVous({ t, delai, lien }: { t: TextesCreeePourVous; delai: string; lien: string }) {
  return (
    <div className={s.bloc} data-soir>
      <h2 className={`t-h4 ${s.titre}`}>{t.titre}</h2>
      <p className="t-note t-left">{t.texte}</p>
      <ul className={s.points}>
        {t.points.map((p) => (
          <li key={p.texte} className={s.point}>
            {isIconName(p.icon) ? <Icon name={p.icon} className="icone" /> : null}
            <span>{p.texte}</span>
          </li>
        ))}
      </ul>
      <p className={`t-note t-left ${s.delai}`} data-delai>
        <Icon name="horloge" className="icone" />
        <span>{delai}</span>
      </p>
      <p className={s.lien}>
        <Link href="/sur-commande#etapes" className="link">
          {lien}
        </Link>
      </p>
    </div>
  );
}
