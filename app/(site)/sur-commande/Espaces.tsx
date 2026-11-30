/**
 * L'engagement, le suivi et le conseil (brief de la créatrice du 09/11 ; refonte du 29/11 : plus de
 * numéros ni de filets verticaux, la frise des étapes reste la seule série numérotée de la page) :
 * trois petits titres en Fraunces italique, l'un sous l'autre dans une seule colonne au fer à
 * gauche, chacun avec son texte et son lien typographique, souligné d'un filet, avec une petite
 * flèche. Chaque espace garde sa destination (la démarche, le suivi des commandes, le rendez-vous).
 */
import Link from "@/components/ui/Link";
import s from "./espaces.module.css";

export interface Espace {
  numero: string;
  nom: string;
  titre: string;
  texte: string;
  lien: { label: string; href: string };
}

export function Espaces({ liste, titre, officiel }: { liste: Espace[]; titre: string; navigation?: { aller: string }; officiel?: boolean }) {
  return (
    <ul className={s.liste} aria-label={titre}>
      {liste.map((e) => (
        <li key={e.numero} className={s.espace} data-officiel={officiel ? "" : undefined}>
          <p className="t-label">{e.nom}</p>
          <h3 className="t-h4">{e.titre}</h3>
          <p className="t-note t-left">{e.texte}</p>
          <Link href={e.lien.href} className={s.lien}>
            <span>{e.lien.label}</span>
            <svg className={s.fleche} viewBox="0 0 24 8" aria-hidden="true" focusable="false">
              <path d="M0 4h22M18.5 0.5 22 4l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>
          </Link>
        </li>
      ))}
    </ul>
  );
}
