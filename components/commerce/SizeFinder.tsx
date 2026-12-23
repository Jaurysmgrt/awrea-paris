"use client";
/**
 * « Trouver ma taille » : trois mesures du corps, la taille conseillée pour cette pièce selon sa
 * coupe, et un geste pour la choisir. Une cliente connectée retrouve ses mesures enregistrées et
 * peut les garder dans son compte.
 */
import { useEffect, useState } from "react";
import { recommendSize, type FitAdvice, type Measures } from "@/lib/fit";
import type { Product, Size } from "@/lib/commerce/types";
import type { Sizes } from "@/lib/customers/types";
import { oublierTaillesDuCompte, rubriqueTaille, taillesDuCompte } from "@/lib/commerce/tailles-compte";
import { useTexts } from "@/components/content/Texts";
import { fill, type CatalogueTexts } from "@/lib/commerce/texts";

const FIELDS: (keyof Measures)[] = ["poitrine", "taille", "hanches"];

export function SizeFinder({ product, onPick }: { product: Product; onPick: (size: Size) => void }) {
  const t = useTexts<CatalogueTexts>("catalogue").mesures;
  const [measures, setMeasures] = useState<Measures>({});
  const [advice, setAdvice] = useState<FitAdvice | null>(null);
  const [save, setSave] = useState(false);
  /** tailles du compte ouvert ; null sans compte */
  const [compte, setCompte] = useState<Sizes | null>(null);
  const [saved, setSaved] = useState("");

  // cliente connectée : mesures retrouvées depuis son compte
  useEffect(() => {
    let alive = true;
    void taillesDuCompte().then((tailles) => {
      if (!alive || !tailles) return;
      setCompte(tailles);
      if (tailles.mesures) setMeasures((m) => ({ ...tailles.mesures, ...m }));
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <form
      className="size-finder stack-s"
      onSubmit={async (e) => {
        e.preventDefault();
        const a = recommendSize(product, measures, t.conseils);
        setAdvice(a);
        setSaved("");
        if (a && save && compte) {
          // les tailles des autres pièces restent : le compte garde le tout, d'un seul bloc
          const rubrique = rubriqueTaille(product);
          const sizes: Sizes = { ...compte, mesures: { ...compte.mesures, ...measures }, ...(rubrique && a.offered ? { [rubrique]: a.size } : {}) };
          const res = await fetch("/api/account/profile", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sizes }),
          }).catch(() => null);
          if (res?.ok) {
            setCompte(sizes);
            oublierTaillesDuCompte();
          }
          setSaved(res?.ok ? t.gardees : "");
        }
      }}
    >
      {/* titre porté par la fenêtre (« Trouver ma taille », comme le bouton qui l'ouvre) */}
      <p className="t-note">{t.aide}</p>
      <div className="form__row form__row--3">
        {FIELDS.map((key) => (
          <div key={key} className="field">
            <label className="field__label" htmlFor={`finder-${key}`}>
              {t[key]}
            </label>
            <input
              id={`finder-${key}`}
              className="field__input"
              type="number"
              inputMode="numeric"
              min={50}
              max={160}
              value={measures[key] ?? ""}
              onChange={(e) => setMeasures((m) => ({ ...m, [key]: e.target.value ? Number(e.target.value) : undefined }))}
            />
          </div>
        ))}
      </div>
      {compte ? (
        <label className="check t-note">
          <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />
          <span>{t.garder}</span>
        </label>
      ) : null}
      <button type="submit" className="btn">
        {t.voir}
      </button>
      <div aria-live="polite" className="stack-s">
        {advice ? (
          <>
            <p className="t-body size-finder__advice">{advice.message}</p>
            {advice.offered ? (
              <button type="button" className="btn btn--solid" onClick={() => onPick(advice.size)}>
                {fill(t.choisir, { taille: advice.size })}
              </button>
            ) : null}
          </>
        ) : null}
        {saved ? <p className="t-note">{saved}</p> : null}
      </div>
    </form>
  );
}
