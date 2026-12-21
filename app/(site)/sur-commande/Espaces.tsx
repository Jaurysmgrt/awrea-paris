/**
 * L'engagement, le suivi et le conseil (brief de la créatrice du 09/11), dans le carnet des étapes
 * (21/12 : « qu'elle fasse moins IA ») : plus de trois cartes numérotées sur un fond gris, ni de
 * carrousel, ni de flèches. Côte à côte sur le blanc dès la tablette (21/12 : « il y a des endroits
 * vides ») : chacun son nom en petit titre, sa phrase, son texte et son lien (la démarche, le suivi
 * des commandes, l'échange avec la créatrice). Mots officiels, mot pour mot (data-officiel).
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

/** `titre` : le nom de la liste lu par les lecteurs d'écran, celui de la section. */
export function Espaces({ liste, officiel, titre }: { liste: Espace[]; officiel?: boolean; titre: string }) {
  return (
    <ul className={s.espaces} aria-label={titre}>
      {liste.map((e) => (
        <li key={e.numero} className={s.espace}>
          <div className={s.officiel} data-officiel={officiel ? "" : undefined}>
            <p className={s.nom}>{e.nom}</p>
            <h3 className={`t-h3 ${s.titre}`}>{e.titre}</h3>
            <p className={`t-body ${s.texte}`}>{e.texte}</p>
          </div>
          <Link href={e.lien.href} className={`link ${s.lien}`}>
            {e.lien.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
