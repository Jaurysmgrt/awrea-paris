"use client";
/**
 * Couleurs d'une pièce, depuis sa fiche dans l'Atelier (20/12 : « qu'on puisse le mettre si on en
 * a envie sur des fiches dans l'Atelier »). Chaque couleur porte un nom de la liste de la Maison et
 * les photos qui la montrent ; sur le site, la fiche affiche une pastille par couleur sous les
 * tailles dès qu'il y en a deux, et la galerie montre les photos de la couleur choisie. La première
 * couleur est celle que la fiche montre d'abord.
 */
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useAtelier } from "./AtelierContext";
import { COULEURS_MAX, NOM_TEINTE, TEINTES, type Teinte } from "@/lib/commerce/couleurs";
import type { CouleurPiece } from "@/lib/commerce/types";

export interface PhotoCouleur {
  /** adresse de la photo sur la pièce */
  src: string;
  /** vignette */
  apercu: string;
  alt: string;
}

export function PieceCouleurs({ handle, initial, photos }: { handle: string; initial: CouleurPiece[]; photos: PhotoCouleur[] }) {
  const atelier = useAtelier();
  const router = useRouter();
  const id = useId();
  const [couleurs, setCouleurs] = useState<CouleurPiece[]>(initial);
  const [depart, setDepart] = useState(JSON.stringify(initial));
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [message, setMessage] = useState("");
  const dirty = JSON.stringify(couleurs) !== depart;
  const libres = TEINTES.filter((t) => !couleurs.some((c) => c.teinte === t));

  const changer = (i: number, f: (c: CouleurPiece) => CouleurPiece) => {
    setCouleurs((l) => l.map((c, k) => (k === i ? f(c) : c)));
    setState("idle");
  };
  const ajouter = () => {
    if (!libres.length) return;
    setCouleurs((l) => [...l, { teinte: libres[0], photos: [] }]);
    setState("idle");
  };
  const retirer = (i: number) => {
    setCouleurs((l) => l.filter((_, k) => k !== i));
    setState("idle");
  };
  const monter = (i: number) => {
    if (i === 0) return;
    setCouleurs((l) => [l[i], ...l.filter((_, k) => k !== i)]);
    setState("idle");
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setMessage("");
    const res = await fetch(atelier.api(`/pieces/${handle}/couleurs`), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ couleurs }) }).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setState("error");
      setMessage(j.error ?? "Les couleurs n’ont pas pu être enregistrées.");
      return;
    }
    setState("done");
    setMessage(couleurs.length >= 2 ? "C’est enregistré. Les pastilles sont sur la fiche de la pièce." : "C’est enregistré. La fiche ne montre aucune pastille tant qu’il n’y a pas deux couleurs.");
    setDepart(JSON.stringify(couleurs));
    router.refresh();
  }

  return (
    <form className="form stack-m" onSubmit={save} noValidate>
      {couleurs.length ? (
        <ol className="piece-couleurs">
          {couleurs.map((c, i) => (
            <li key={c.teinte} className="piece-couleurs__couleur stack-s">
              <div className="piece-couleurs__tete">
                <span className={`pastille__teinte pastille__teinte--${c.teinte}`} aria-hidden="true" />
                <div className="field">
                  <label className="field__label" htmlFor={`${id}-${i}`}>
                    {i === 0 ? "Couleur montrée d’abord" : `Couleur ${i + 1}`}
                  </label>
                  <select id={`${id}-${i}`} className="field__input" value={c.teinte} onChange={(e) => changer(i, (x) => ({ ...x, teinte: e.target.value as Teinte }))}>
                    {[c.teinte, ...libres].map((t) => (
                      <option key={t} value={t}>
                        {NOM_TEINTE[t]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="piece-couleurs__gestes">
                  {i > 0 ? (
                    <button type="button" className="btn btn--link" onClick={() => monter(i)}>
                      Montrer d’abord
                    </button>
                  ) : null}
                  <button type="button" className="btn btn--link" onClick={() => retirer(i)} aria-label={`Retirer la couleur ${NOM_TEINTE[c.teinte].toLowerCase()}`}>
                    Retirer
                  </button>
                </div>
              </div>
              <fieldset className="stack-2xs">
                <legend className="field__label">Photos de cette couleur</legend>
                <ul className="piece-couleurs__photos">
                  {photos.map((ph) => (
                    <li key={ph.src}>
                      <label className="piece-couleurs__photo">
                        {/* vignette de l'Atelier, servie par la Maison */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={ph.apercu} alt="" width={96} height={128} loading="lazy" />
                        <span className="check">
                          <input
                            type="checkbox"
                            checked={c.photos.includes(ph.src)}
                            onChange={(e) => changer(i, (x) => ({ ...x, photos: e.target.checked ? [...x.photos, ph.src] : x.photos.filter((s) => s !== ph.src) }))}
                            aria-label={`${ph.alt}, couleur ${NOM_TEINTE[c.teinte].toLowerCase()}`}
                          />
                          <span className="t-note">{ph.alt}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            </li>
          ))}
        </ol>
      ) : (
        <p className="t-note">Cette pièce n’existe qu’en une couleur : la fiche ne montre aucune pastille.</p>
      )}

      <p className="t-note">
        Une pastille par couleur s’affiche sous les tailles dès qu’il y a deux couleurs. Une photo cochée dans aucune couleur (un détail, le dos) se montre avec toutes les couleurs.
      </p>

      <div className="piece-gestes">
        {couleurs.length < COULEURS_MAX ? (
          <button type="button" className="btn btn--outline" onClick={ajouter}>
            Ajouter une couleur
          </button>
        ) : null}
        <button type="submit" className="btn" disabled={!dirty || state === "busy"}>
          {state === "busy" ? "Enregistrement…" : "Enregistrer les couleurs"}
        </button>
      </div>
      <p className="t-note" role="status">
        {state === "error" ? "" : message}
      </p>
      <p className="field__error" role="alert">
        {state === "error" ? message : ""}
      </p>
    </form>
  );
}
