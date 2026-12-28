"use client";
import { useState } from "react";

/** `discret` : un geste parmi d'autres sur une ligne (lien en demi-gras), plutôt qu'un bouton. */
export function CopyButton({ text, label = "Copier", discret = false }: { text: string; label?: string; discret?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={discret ? "btn btn--link" : "btn btn--outline"}
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }}
    >
      {done ? "Copié" : label}
    </button>
  );
}
