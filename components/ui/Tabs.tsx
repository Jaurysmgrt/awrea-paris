"use client";
/**
 * Rubriques accessibles (motif ARIA « tabs ») : flèches dans les deux sens, Début/Fin, une seule
 * rubrique dans l'ordre de tabulation. Sur ordinateur, une colonne, chaque rubrique suivie de son état
 * (« À compléter », « 2 pièces gardées ») ; sur téléphone, les noms seuls, sur plusieurs lignes.
 */
import { useId, useRef } from "react";

export function Tabs<T extends string>({ label, items, value, onChange, children }: { label: string; items: { id: T; label: string; etat?: string }[]; value: T; onChange: (id: T) => void; children: React.ReactNode }) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const focusAt = (i: number) => {
    const n = (i + items.length) % items.length;
    refs.current[n]?.focus();
    onChange(items[n].id);
  };
  return (
    <div className="tabs-wrap">
      <div role="tablist" aria-label={label} className="tabs">
        {items.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            type="button"
            id={`${base}-tab-${t.id}`}
            aria-selected={value === t.id}
            aria-controls={`${base}-panel`}
            tabIndex={value === t.id ? 0 : -1}
            className="tab"
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") focusAt(i + 1);
              else if (e.key === "ArrowLeft" || e.key === "ArrowUp") focusAt(i - 1);
              else if (e.key === "Home") focusAt(0);
              else if (e.key === "End") focusAt(items.length - 1);
              else return;
              e.preventDefault();
            }}
          >
            <span className="tab__nom">{t.label}</span>
            {t.etat ? <span className="tab__etat">{t.etat}</span> : null}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${value}`} className="tabs__panel" tabIndex={0}>
        {children}
      </div>
    </div>
  );
}
