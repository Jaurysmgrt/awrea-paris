/**
 * Titre découpé en mots et en lettres (simples <span> en ligne, le crénage du caractère est
 * conservé), affiché d'un bloc : l'effet d'écriture lettre par lettre est retiré depuis le 25/10
 * (« trop IA », demande de la créatrice). Les lecteurs d'écran lisent le titre entier ; le
 * découpage leur est masqué.
 */
import { Fragment } from "react";
import { stegaClean } from "@/lib/edition/stega";

type Props = {
  text: string;
  as?: "h1" | "h2" | "p";
  className?: string;
  id?: string;
  /** langue du titre quand elle diffère de celle de la page (texte resté en français sous /en) */
  lang?: string;
  style?: React.CSSProperties;
};

export function SplitTitle({ text, as: Tag = "h1", className = "", id, lang, style }: Props) {
  let i = 0;
  // mode Édition : la marque invisible reste d'un seul tenant, à la fin du titre animé, pour que
  // l'éditeur retrouve le texte d'un clic sur n'importe quelle lettre
  const clean = stegaClean(text);
  const mark = clean !== text && text.startsWith(clean) ? text.slice(clean.length) : "";
  const words = clean.split(" ");
  return (
    <Tag id={id} className={`split ${className}`} lang={lang} style={style}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, w) => (
          // l'espace reste hors du mot insécable : la ligne peut se couper entre deux mots
          <Fragment key={w}>
            {w ? " " : null}
            <span className="split__word">
              {Array.from(word).map((ch) => (
                <span key={i} className="split__char" style={{ "--i": i++ } as React.CSSProperties}>
                  {ch}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
        {mark}
      </span>
    </Tag>
  );
}
