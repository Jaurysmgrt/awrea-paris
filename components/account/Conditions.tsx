"use client";
/**
 * Les conditions générales d'utilisation avant d'ouvrir l'espace : la dernière étape d'un compte qui
 * se crée (retour de Google), ou leur nouvelle version pour un compte existant. Le bouton dit ce
 * qu'il fait : « Créer mon compte », ou « Accepter et continuer ».
 */
import { useEffect, useRef, useState } from "react";
import { useChampsManquants } from "@/components/ui/useChampsManquants";
import { accountCopy as t } from "@/content/fr/account";
import { montrer } from "./montrer";
import { TermsCheckbox } from "./TermsCheckbox";

export function Conditions({ creation, email, onAccepted, onAutre }: { creation: boolean; email: string; onAccepted: () => Promise<void>; onAutre: () => void }) {
  const c = creation ? t.terms.creation : t.terms.change;
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { manquants, verifier, effacer } = useChampsManquants<"terms">();
  const form = useRef<HTMLFormElement>(null);
  // au retour de Google, l'étape entière et son bouton sont à l'écran
  useEffect(() => montrer(form.current), []);

  return (
    <form
      ref={form}
      className="account-login stack-m"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !verifier(e.currentTarget)) return;
        setBusy(true);
        setError(null);
        // la lettre : seulement si la case est cochée (non cochée, elle ne désinscrit personne)
        const res = await fetch("/api/account/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ acceptTerms: true, ...(creation && marketing ? { marketingEmail: true } : {}) }),
        }).catch(() => null);
        if (!res?.ok) {
          setBusy(false);
          setError(t.terms.erreur);
          return;
        }
        await onAccepted();
      }}
    >
      <div className="stack t-center">
        <h2 tabIndex={-1} className="t-h2 t-center">
          {c.title}
        </h2>
        <p className="t-body">{c.text(email)}</p>
      </div>
      <div className="stack-s">
        <TermsCheckbox
          kind="cgu"
          checked={terms}
          onChange={(v) => {
            setTerms(v);
            effacer("terms");
          }}
          invalid={manquants.terms}
          describedBy={manquants.terms ? "cgu-erreur" : undefined}
        />
        {manquants.terms ? (
          <p id="cgu-erreur" className="field__error">
            {t.login.manquants.terms}
          </p>
        ) : null}
        {creation ? (
          <label className="check t-note">
            <input type="checkbox" name="marketing" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
            <span>{t.login.marketing}</span>
          </label>
        ) : null}
      </div>
      {error ? (
        <p className="field__error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="account-login__fin">
        <button type="submit" className="btn btn--block" aria-busy={busy || undefined}>
          {busy ? c.envoi : c.accept}
        </button>
        <button type="button" className="link link--quiet" onClick={onAutre}>
          {t.terms.autre}
        </button>
      </div>
    </form>
  );
}
