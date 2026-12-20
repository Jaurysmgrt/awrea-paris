"use client";
/**
 * Fiche d'une pièce, depuis l'Atelier (19/12, « on peut changer la description mais pas le reste,
 * composition, entretien ») : les rubriques que la cliente lit sur la fiche publique, rangées comme
 * elle les voit. La pièce (détails), les matières (composition en pourcentages, doublure,
 * entretien), la taille (coupe, taille portée par la mannequin). Un texte encore « à compléter »
 * est montré vide. Seules les rubriques changées sont envoyées. Depuis le 20/12, chaque matière
 * peut être détaillée en fibres (une maille de 50 % polyester et 50 % élasthanne), 100 % au total.
 */
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { useAtelier } from "./AtelierContext";
import { aCompleter, erreurComposition, FICHE_MAX, lignes } from "@/lib/commerce/statut-pieces";
import type { Material } from "@/lib/commerce/types";

export interface FicheInitiale {
  details: string[];
  materials: Material[];
  lining: string;
  care: string[];
  fit: string;
  model: string;
}

type Part = { name: string; percent: string };
/** une matière, et son détail en fibres quand la créatrice l'ouvre */
type Ligne = Part & { fibres?: Part[] };

const vide = (): Part => ({ name: "", percent: "" });
const liste = (l: string[]) => (l.some(aCompleter) ? "" : l.join("\n"));
const texte = (t: string) => (aCompleter(t) ? "" : t);
const versLignes = (m: Material[]): Ligne[] =>
  m.length
    ? m.map((x) => ({ name: x.name, percent: String(x.percent), ...(x.fibres?.length ? { fibres: x.fibres.map((f) => ({ name: f.name, percent: String(f.percent) })) } : {}) }))
    : [vide()];
const remplie = (x: Part) => Boolean(x.name.trim() || x.percent.trim());
/** un pourcentage illisible devient NaN, refusé par la vérification */
const nombre = (t: string) => (t.trim() ? Number(t.replace(",", ".")) : NaN);
/** lignes remplies seulement, matières comme fibres */
const composition = (l: Ligne[]): Material[] =>
  l
    .filter((x) => remplie(x) || x.fibres?.some(remplie))
    .map((x) => {
      const fibres = (x.fibres ?? []).filter(remplie).map((f) => ({ name: f.name.trim(), percent: nombre(f.percent) }));
      return { name: x.name.trim(), percent: nombre(x.percent), ...(fibres.length ? { fibres } : {}) };
    });
const totalDe = (l: { percent: number }[]) => l.reduce((s, m) => s + (Number.isFinite(m.percent) ? m.percent : 0), 0);

export function PieceFiche({ handle, initial }: { handle: string; initial: FicheInitiale }) {
  const atelier = useAtelier();
  const router = useRouter();
  const id = useId();
  const depart = useMemo(
    () => ({ details: liste(initial.details), lining: texte(initial.lining), care: liste(initial.care), fit: texte(initial.fit), model: texte(initial.model) }),
    [initial],
  );
  const matieresDepart = useMemo(() => JSON.stringify(composition(versLignes(initial.materials))), [initial]);
  const [f, setF] = useState(depart);
  const [matieres, setMatieres] = useState<Ligne[]>(() => versLignes(initial.materials));
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const change = (k: keyof typeof depart) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const changeMatiere = (i: number, k: keyof Part) => (e: React.ChangeEvent<HTMLInputElement>) => setMatieres((l) => l.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)));
  /** le détail d'une matière : l'ouvrir, changer une fibre, en ajouter, en retirer (la dernière referme le détail) */
  const fibresDe = (i: number, maj: (f: Part[]) => Part[]) =>
    setMatieres((l) =>
      l.map((x, j) => {
        if (j !== i) return x;
        const fibres = maj(x.fibres ?? []);
        return fibres.length ? { ...x, fibres } : { name: x.name, percent: x.percent };
      }),
    );
  const changeFibre = (i: number, n: number, k: keyof Part) => (e: React.ChangeEvent<HTMLInputElement>) => fibresDe(i, (f) => f.map((x, j) => (j === n ? { ...x, [k]: e.target.value } : x)));
  const compo = composition(matieres);
  const total = totalDe(compo);
  const compoChangee = JSON.stringify(compo) !== matieresDepart;
  const dirty = compoChangee || (Object.keys(depart) as (keyof typeof depart)[]).some((k) => f[k] !== depart[k]);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const erreur = compoChangee ? erreurComposition(compo) : null;
    if (erreur) {
      setState("error");
      setMessage(erreur);
      return;
    }
    setState("busy");
    setMessage("");
    const corps = {
      ...(f.details !== depart.details ? { details: f.details } : {}),
      ...(compoChangee ? { materials: compo } : {}),
      ...(f.lining !== depart.lining ? { lining: f.lining } : {}),
      ...(f.care !== depart.care ? { care: f.care } : {}),
      ...(f.fit !== depart.fit ? { fit: f.fit } : {}),
      ...(f.model !== depart.model ? { model: f.model } : {}),
    };
    const res = await fetch(atelier.api(`/pieces/${handle}`), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setState("error");
      setMessage(j.error ?? "La fiche n’a pas pu être enregistrée.");
      return;
    }
    setState("done");
    setMessage(typeof j.summary === "string" && j.summary.includes("Édition") ? "C’est enregistré. La version anglaise de la fiche est à relire dans l’Édition." : "C’est enregistré.");
    // la fiche telle que le serveur la garde : une entrée par ligne, espaces retirés
    setF({ details: lignes(f.details).join("\n"), lining: f.lining.trim(), care: lignes(f.care).join("\n"), fit: f.fit.trim(), model: f.model.trim() });
    setMatieres(versLignes(compo));
    router.refresh();
  }

  return (
    <form className="form stack-m" onSubmit={save} noValidate>
      <fieldset className="stack-s">
        <legend className="t-h4">La pièce</legend>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-details`}>
            Détails
          </label>
          <textarea id={`${id}-details`} className="field__input" rows={5} maxLength={3000} value={f.details} onChange={change("details")} aria-describedby={`${id}-details-aide`} />
          <p className="t-note" id={`${id}-details-aide`}>
            Un détail par ligne, {FICHE_MAX.details} au plus. Ils s’affichent sous la description.
          </p>
        </div>
      </fieldset>

      <fieldset className="stack-s">
        <legend className="t-h4">Les matières</legend>
        <fieldset className="stack-s" aria-describedby={`${id}-compo-aide`}>
          <legend className="field__label">Composition</legend>
          <p className="t-note" id={`${id}-compo-aide`}>
            Une matière par ligne avec son pourcentage, 100 % au total. Total actuel : {total} %. Le bouton Détailler donne les fibres d’une matière, par exemple une maille de 50 % polyester et 50 % élasthanne.
          </p>
          <ul className="fiche-matieres">
            {matieres.map((m, i) => {
              const nom = m.name.trim();
              const fibres = m.fibres;
              const totalFibres = fibres ? totalDe(fibres.filter(remplie).map((f) => ({ percent: nombre(f.percent) }))) : 0;
              return (
                <li key={i} className="fiche-matieres__matiere">
                  <div className="fiche-matieres__ligne">
                    <div className="field">
                      <label className="field__label" htmlFor={`${id}-matiere-${i}`}>
                        Matière {i + 1}
                      </label>
                      <input id={`${id}-matiere-${i}`} className="field__input" maxLength={60} value={m.name} onChange={changeMatiere(i, "name")} placeholder="dentelle" />
                    </div>
                    <div className="field">
                      <label className="field__label" htmlFor={`${id}-pourcent-${i}`}>
                        Pourcentage<span className="sr-only"> de la matière {i + 1}</span>
                      </label>
                      <input id={`${id}-pourcent-${i}`} className="field__input" inputMode="numeric" maxLength={3} value={m.percent} onChange={changeMatiere(i, "percent")} />
                    </div>
                    <div className="fiche-matieres__gestes">
                      {fibres ? null : (
                        <button type="button" className="btn btn--link" onClick={() => fibresDe(i, () => [vide()])} aria-label={nom ? `Détailler ${nom}` : `Détailler la matière ${i + 1}`}>
                          Détailler
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn--link"
                        onClick={() => setMatieres((l) => (l.length > 1 ? l.filter((_, j) => j !== i) : [vide()]))}
                        aria-label={nom ? `Retirer ${nom}` : `Retirer la matière ${i + 1}`}
                      >
                        Retirer
                      </button>
                    </div>
                  </div>
                  {fibres ? (
                    <fieldset className="fiche-fibres" aria-describedby={`${id}-fibres-aide-${i}`}>
                      <legend className="field__label">Détail de la matière {i + 1}</legend>
                      <p className="t-note" id={`${id}-fibres-aide-${i}`}>
                        Ses fibres, 100 % au total. Total actuel : {totalFibres} %.
                      </p>
                      <ul className="fiche-matieres">
                        {fibres.map((f, n) => (
                          <li key={n} className="fiche-matieres__ligne">
                            <div className="field">
                              <label className="field__label" htmlFor={`${id}-fibre-${i}-${n}`}>
                                Fibre {n + 1}
                                <span className="sr-only"> de la matière {i + 1}</span>
                              </label>
                              <input id={`${id}-fibre-${i}-${n}`} className="field__input" maxLength={60} value={f.name} onChange={changeFibre(i, n, "name")} placeholder="polyester" />
                            </div>
                            <div className="field">
                              <label className="field__label" htmlFor={`${id}-fibre-pourcent-${i}-${n}`}>
                                Pourcentage
                                <span className="sr-only">
                                  {" "}
                                  de la fibre {n + 1} de la matière {i + 1}
                                </span>
                              </label>
                              <input id={`${id}-fibre-pourcent-${i}-${n}`} className="field__input" inputMode="numeric" maxLength={3} value={f.percent} onChange={changeFibre(i, n, "percent")} />
                            </div>
                            <button
                              type="button"
                              className="btn btn--link"
                              onClick={() => fibresDe(i, (l) => l.filter((_, j) => j !== n))}
                              aria-label={f.name.trim() ? `Retirer ${f.name.trim()} du détail` : `Retirer la fibre ${n + 1} de la matière ${i + 1}`}
                            >
                              Retirer
                            </button>
                          </li>
                        ))}
                      </ul>
                      {fibres.length < FICHE_MAX.fibres ? (
                        <div>
                          <button type="button" className="btn btn--outline" onClick={() => fibresDe(i, (l) => [...l, vide()])} aria-label={`Ajouter une fibre à la matière ${i + 1}`}>
                            Ajouter une fibre
                          </button>
                        </div>
                      ) : null}
                    </fieldset>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {matieres.length < FICHE_MAX.materials ? (
            <div>
              <button type="button" className="btn btn--outline" onClick={() => setMatieres((l) => [...l, vide()])}>
                Ajouter une matière
              </button>
            </div>
          ) : null}
        </fieldset>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-doublure`}>
            Doublure
          </label>
          <input id={`${id}-doublure`} className="field__input" maxLength={200} value={f.lining} onChange={change("lining")} aria-describedby={`${id}-doublure-aide`} />
          <p className="t-note" id={`${id}-doublure-aide`}>
            Facultatif. Une phrase, sous la composition.
          </p>
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-entretien`}>
            Entretien
          </label>
          <textarea id={`${id}-entretien`} className="field__input" rows={4} maxLength={3000} value={f.care} onChange={change("care")} aria-describedby={`${id}-entretien-aide`} />
          <p className="t-note" id={`${id}-entretien-aide`}>
            Un conseil par ligne, {FICHE_MAX.care} au plus.
          </p>
        </div>
      </fieldset>

      <fieldset className="stack-s">
        <legend className="t-h4">La taille</legend>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-coupe`}>
            Coupe
          </label>
          <textarea id={`${id}-coupe`} className="field__input" rows={3} maxLength={600} value={f.fit} onChange={change("fit")} aria-describedby={`${id}-coupe-aide`} />
          <p className="t-note" id={`${id}-coupe-aide`}>
            Lue dans la fenêtre du guide des tailles.
          </p>
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-mannequin`}>
            Taille portée par la mannequin
          </label>
          <input id={`${id}-mannequin`} className="field__input" maxLength={200} value={f.model} onChange={change("model")} aria-describedby={`${id}-mannequin-aide`} />
          <p className="t-note" id={`${id}-mannequin-aide`}>
            Facultatif. Par exemple : la mannequin mesure 1,75 m et porte la taille S. Affichée sous le choix de la taille.
          </p>
        </div>
      </fieldset>

      <div>
        <button type="submit" className="btn" disabled={!dirty || state === "busy"}>
          {state === "busy" ? "Enregistrement…" : "Enregistrer la fiche"}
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
