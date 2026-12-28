"use client";
/**
 * Codes promo de l'Atelier : les codes rangés par état (actifs, à venir, terminés), et une seule fiche
 * pour en créer ou en changer un. L'essentiel d'abord (le code, la réduction, les dates) ; le reste
 * (achat minimum, nombre de commandes, note) sous « Plus de réglages ». Un exemple avec les vraies pièces
 * dit tout de suite ce que la cliente paiera. Le serveur vérifie tout à nouveau
 * (app/api/gestion/promotions).
 */
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatPrice } from "@/lib/format";
import { normaliserCode, POURCENTAGE_MAX, proposerCode, remiseDuCode, RESTE_MINIMUM, type CodePromo, type EtatCode, type TypeRemise } from "@/lib/promo/regles";
import { ActionButton } from "./ActionButton";
import { useAtelier } from "./AtelierContext";
import { CopyButton } from "./CopyButton";

export interface LigneCode extends CodePromo {
  etat: EtatCode;
  /** « 10 % » ou « 20 € » */
  reduction: string;
  conditions: string;
  bilan: string;
  servi: boolean;
}
interface Piece {
  titre: string;
  prix: number;
}

/** le titre du groupe dit déjà « Actifs » ou « À venir » ; seuls les autres précisent pourquoi */
const POURQUOI: Partial<Record<EtatCode, string>> = { termine: "Terminé", epuise: "Épuisé", arrete: "Arrêté" };
const GROUPES: { titre: string; etats: EtatCode[] }[] = [
  { titre: "Actifs", etats: ["actif"] },
  { titre: "À venir", etats: ["a-venir"] },
  { titre: "Terminés ou arrêtés", etats: ["termine", "epuise", "arrete"] },
];

const hasard = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
/** « 49,90 » → 4990 ; vide ou illisible → undefined */
const enCentimes = (v: string) => {
  const n = Number(v.trim().replace(/\s/g, "").replace(",", "."));
  return v.trim() && Number.isFinite(n) ? Math.round(n * 100) : undefined;
};
const enEuros = (centimes: number | undefined) => (centimes ? (centimes / 100).toLocaleString("fr-FR", { useGrouping: false, maximumFractionDigits: 2 }) : "");
const minuscule = (titre: string) => titre.charAt(0).toLowerCase() + titre.slice(1);

export function CodesPromo({ codes, pieces, aujourdhui }: { codes: LigneCode[]; pieces: Piece[]; aujourdhui: string }) {
  const atelier = useAtelier();
  const [fiche, setFiche] = useState<"fermee" | "nouveau" | LigneCode>("fermee");
  const [fait, setFait] = useState("");
  const api = atelier.api("/promotions");
  const ouvrir = (f: "nouveau" | LigneCode) => {
    setFait("");
    setFiche(f);
  };

  return (
    <>
      <div className="promo-tete">
        {fiche === "fermee" ? (
          <button type="button" className="btn" onClick={() => ouvrir("nouveau")}>
            Créer un code
          </button>
        ) : (
          <FicheCode
            key={typeof fiche === "string" ? "nouveau" : fiche.code}
            code={typeof fiche === "string" ? undefined : fiche}
            pris={codes.map((c) => c.code)}
            pieces={pieces}
            aujourdhui={aujourdhui}
            fermer={(message) => {
              setFiche("fermee");
              setFait(message ?? "");
            }}
          />
        )}
        <p className="t-note" role="status">
          {fait}
        </p>
      </div>

      {GROUPES.map((g, i) => {
        const lignes = codes.filter((c) => g.etats.includes(c.etat));
        if (!lignes.length && i > 0) return null;
        const id = `promo-${g.etats[0]}`;
        return (
          <section key={id} className="panel" aria-labelledby={id}>
            <h2 id={id} className="t-h3">
              {g.titre}
            </h2>
            {lignes.length ? (
              <ul className="promo-liste">
                {lignes.map((c) => (
                  <li key={c.code} className="promo">
                    <p className="promo__reduction">{c.reduction}</p>
                    <div className="promo__texte">
                      <p className="promo__code">
                        <span>{c.code}</span>
                        {POURQUOI[c.etat] ? <span className="status status--info">{POURQUOI[c.etat]}</span> : null}
                      </p>
                      <p className="t-note t-left">{c.conditions.charAt(0).toUpperCase() + c.conditions.slice(1)}</p>
                      <p className="t-note t-left">{c.bilan}</p>
                      {c.note ? <p className="t-note t-left">{`Votre note : ${c.note}`}</p> : null}
                    </div>
                    <div className="promo__gestes">
                      <CopyButton text={c.code} discret />
                      <button type="button" className="btn btn--link" onClick={() => ouvrir(c)}>
                        Modifier
                        <span className="sr-only"> le code {c.code}</span>
                      </button>
                      {c.etat === "arrete" ? <ActionButton endpoint={api} body={{ action: "reprendre", code: c.code }} label="Remettre en route" variant="quiet" /> : null}
                      {c.etat === "actif" || c.etat === "a-venir" ? <ActionButton endpoint={api} body={{ action: "arreter", code: c.code }} label="Arrêter" variant="quiet" /> : null}
                      {c.servi ? null : <ActionButton endpoint={api} body={{ action: "supprimer", code: c.code }} label="Supprimer" variant="quiet" confirm={`Supprimer le code ${c.code} ? Il n’a jamais servi.`} confirmLabel="Supprimer le code" />}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="t-note t-left">Aucun code actif aujourd’hui.</p>
            )}
          </section>
        );
      })}
    </>
  );
}

function FicheCode({ code, pris, pieces, aujourdhui, fermer }: { code?: LigneCode; pris: string[]; pieces: Piece[]; aujourdhui: string; fermer: (message?: string) => void }) {
  const atelier = useAtelier();
  const router = useRouter();
  const id = useId();
  const f = (nom: string) => `${id}-${nom}`;
  const titre = useRef<HTMLHeadingElement>(null);
  const [nom, setNom] = useState(code?.code ?? "");
  const [type, setType] = useState<TypeRemise>(code?.type ?? "pourcentage");
  const [valeur, setValeur] = useState(code ? (code.type === "pourcentage" ? String(code.valeur) : enEuros(code.valeur)) : "");
  const [debut, setDebut] = useState(code?.debut ?? "");
  const [fin, setFin] = useState(code?.fin ?? "");
  const [uneFois, setUneFois] = useState(code?.uneFois ?? true);
  const [minimum, setMinimum] = useState(enEuros(code?.minimum));
  const [limite, setLimite] = useState(code?.limite ? String(code.limite) : "");
  const [note, setNote] = useState(code?.note ?? "");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");

  // la fiche s'ouvre : on arrive sur son titre (clavier, lecteur d'écran, téléphone)
  useEffect(() => {
    titre.current?.focus({ preventScroll: true });
    titre.current?.scrollIntoView({ block: "nearest" });
  }, []);

  const nombre = type === "pourcentage" ? (/^\d{1,3}$/.test(valeur.trim()) ? Number(valeur) : undefined) : enCentimes(valeur);
  const mini = enCentimes(minimum);
  const lisible = nombre && (type === "montant" || nombre <= POURCENTAGE_MAX) ? { type, valeur: nombre } : null;

  /** Ce que paiera la cliente, avec la pièce la moins chère et la plus chère que le code concerne. */
  const concernees = pieces.filter((p) => !mini || p.prix >= mini);
  const exemples = lisible ? [concernees[0], concernees.at(-1)].filter((p, i, l): p is Piece => Boolean(p) && (i === 0 || p !== l[0])) : [];
  const avant = exemples.map((p) => `${minuscule(p.titre)} passe de ${formatPrice(p.prix)} à ${formatPrice(p.prix - remiseDuCode(lisible!, p.prix))}`).join(", ");
  const tropGrand = lisible?.type === "montant" && exemples[0] && exemples[0].prix - RESTE_MINIMUM <= lisible.valeur ? exemples[0] : null;

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    if (occupe) return;
    const propre = normaliserCode(nom);
    // les oublis se disent ici, en mots simples ; le serveur vérifie tout à nouveau
    const oubli = propre.length < 4 ? "Donnez au code au moins 4 lettres ou chiffres." : !nombre ? "Indiquez la réduction." : type === "pourcentage" && nombre > POURCENTAGE_MAX ? `Une réduction ne dépasse pas ${POURCENTAGE_MAX}\u00a0%.` : "";
    setErreur(oubli);
    if (oubli) return;
    setOccupe(true);
    const n = Number(limite);
    const res = await fetch(atelier.api("/promotions"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: code ? "modifier" : "creer",
        fiche: { code: propre, type, valeur: nombre, debut: debut || undefined, fin: fin || undefined, minimum: mini, limite: limite.trim() ? n : undefined, uneFois, note: note.trim() || undefined },
      }),
    }).catch(() => null);
    const j = res ? ((await res.json().catch(() => ({}))) as { error?: string }) : {};
    setOccupe(false);
    if (!res?.ok) return setErreur(j.error ?? "L’enregistrement n’a pas abouti. Réessayez dans un instant.");
    fermer(code ? `Le code ${propre} est modifié.` : `Le code ${propre} est créé.`);
    router.refresh();
  }

  return (
    <form className="promo-fiche panel stack-m" onSubmit={enregistrer} noValidate aria-labelledby={f("titre")}>
      <h2 id={f("titre")} ref={titre} tabIndex={-1} className="t-h3">
        {code ? `Modifier ${code.code}` : "Nouveau code"}
      </h2>

      {code ? null : (
        <div className="promo-fiche__code">
          <div className="field">
            <label className="field__label" htmlFor={f("code")}>
              Le code
            </label>
            <input id={f("code")} className="field__input" value={nom} maxLength={24} placeholder="NOEL10" autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => setNom(e.target.value)} onBlur={() => setNom(normaliserCode(nom))} />
          </div>
          <button type="button" className="btn btn--outline" onClick={() => setNom(proposerCode(hasard, new Set(pris)))}>
            Générer un code
          </button>
        </div>
      )}

      <div className="promo-fiche__reduction">
        <div className="field">
          <label className="field__label" htmlFor={f("valeur")}>
            La réduction
          </label>
          <input id={f("valeur")} className="field__input" value={valeur} inputMode={type === "pourcentage" ? "numeric" : "decimal"} placeholder={type === "pourcentage" ? "10" : "20"} autoComplete="off" onChange={(e) => setValeur(e.target.value)} />
        </div>
        <div role="group" aria-label="En pourcentage ou en euros" className="promo-fiche__unite">
          {(["pourcentage", "montant"] as const).map((x) => (
            <button key={x} type="button" className="chip" aria-pressed={type === x} onClick={() => setType(x)}>
              {x === "pourcentage" ? "En %" : "En €"}
            </button>
          ))}
        </div>
      </div>
      {avant ? <p className="t-note t-left" role="status">{`Avec ce code, ${avant}.`}</p> : null}
      {tropGrand ? <p className="field__error">{`Cette réduction couvre presque tout le prix : ${minuscule(tropGrand.titre)} ne coûterait plus que ${formatPrice(tropGrand.prix - remiseDuCode(lisible!, tropGrand.prix))}. Ajoutez un achat minimum dans « Plus de réglages ».`}</p> : null}

      <div className="form__row">
        <div className="field">
          <label className="field__label" htmlFor={f("debut")}>
            Premier jour
          </label>
          <input id={f("debut")} type="date" className="field__input" value={debut} onChange={(e) => setDebut(e.target.value)} aria-describedby={f("debut-aide")} />
          <span id={f("debut-aide")} className="field__hint">
            Vide : dès maintenant.
          </span>
        </div>
        <div className="field">
          <label className="field__label" htmlFor={f("fin")}>
            Dernier jour
          </label>
          <input id={f("fin")} type="date" className="field__input" value={fin} min={debut || aujourdhui} onChange={(e) => setFin(e.target.value)} aria-describedby={f("fin-aide")} />
          <span id={f("fin-aide")} className="field__hint">
            Vide : jusqu’à ce que vous l’arrêtiez.
          </span>
        </div>
      </div>

      <label className="check">
        <input type="checkbox" checked={uneFois} onChange={(e) => setUneFois(e.target.checked)} />
        <span>Une seule fois par cliente</span>
      </label>

      <details className="disclosure" open={Boolean(code?.minimum || code?.limite || code?.note) || undefined}>
        <summary>Plus de réglages</summary>
        <div className="disclosure__body stack-m">
          <div className="form__row">
            <div className="field">
              <label className="field__label" htmlFor={f("minimum")}>
                Achat minimum, en euros
              </label>
              <input id={f("minimum")} className="field__input" value={minimum} inputMode="decimal" placeholder="100" autoComplete="off" onChange={(e) => setMinimum(e.target.value)} />
            </div>
            <div className="field">
              <label className="field__label" htmlFor={f("limite")}>
                Nombre de commandes au plus
              </label>
              <input id={f("limite")} className="field__input" value={limite} inputMode="numeric" placeholder="50" autoComplete="off" onChange={(e) => setLimite(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label className="field__label" htmlFor={f("note")}>
              Note pour vous
            </label>
            <input id={f("note")} className="field__input" value={note} maxLength={120} placeholder="Offert à une cliente fidèle" autoComplete="off" onChange={(e) => setNote(e.target.value)} />
            <span className="field__hint">Les clientes ne la voient pas.</span>
          </div>
        </div>
      </details>

      {erreur ? (
        <p className="field__error" role="alert">
          {erreur}
        </p>
      ) : null}
      <div className="promo__gestes">
        <button type="submit" className="btn" disabled={occupe} aria-busy={occupe || undefined}>
          {occupe ? "Un instant…" : code ? "Enregistrer" : "Créer le code"}
        </button>
        <button type="button" className="btn btn--outline" onClick={() => fermer()}>
          Annuler
        </button>
      </div>
    </form>
  );
}
