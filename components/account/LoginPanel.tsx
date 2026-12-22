"use client";
/**
 * Connexion et création de compte : code à usage unique par e-mail (sans mot de passe),
 * ou Google / Apple quand ils sont activés (lib/auth/fournisseurs.ts). La création exige l'acceptation des CGU (case à cocher ;
 * avec Google ou Apple, au retour si elle ne l'est pas). Un champ oublié est
 * dit sous lui, jamais par la bulle du navigateur (useChampsManquants).
 */
import { useEffect, useState } from "react";
import { TermsCheckbox } from "./TermsCheckbox";
import { useChampsManquants } from "@/components/ui/useChampsManquants";
import { Turnstile } from "@/components/security/Turnstile";
import { accountCopy as t } from "@/content/fr/account";
import type { Fournisseur } from "@/lib/auth/fournisseurs";

type Mode = "login" | "signup";

export function LoginPanel({ onSignedIn, fournisseurs, notice }: { onSignedIn: () => void; fournisseurs: Fournisseur[]; notice?: string | null }) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [step, setStep] = useState<"email" | "code">("email");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(notice ?? null);
  const [token, setToken] = useState<string | null>(null);
  /** Google ou Apple en train de s'ouvrir : le bouton le dit, à l'encre (jamais grisé), le temps du départ */
  const [depart, setDepart] = useState<Fournisseur | null>(null);
  const { manquants, verifier, effacer } = useChampsManquants<"email" | "terms" | "code">();

  async function requestCode(e?: React.FormEvent<HTMLFormElement>) {
    e?.preventDefault();
    if (e && !verifier(e.currentTarget)) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/account/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, mode, terms, marketing, turnstile: token ?? undefined }),
    }).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) {
      setError(j.error ?? t.login.failed);
      if (res?.status === 404) setMode("signup");
      return;
    }
    setDemoCode(j.demoCode ?? null);
    setStep("code");
  }

  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!verifier(e.currentTarget)) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/account/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, code }) }).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setError(j.error ?? t.login.failed);
    onSignedIn();
  }

  // page retrouvée telle quelle par « Précédent » depuis Google : le bouton reprend son nom
  useEffect(() => {
    const retour = (e: PageTransitionEvent) => e.persisted && setDepart(null);
    window.addEventListener("pageshow", retour);
    return () => window.removeEventListener("pageshow", retour);
  }, []);

  /**
   * Le bouton part toujours, case cochée ou non (22/12, « quand je clique sur créer un compte avec
   * Google rien ne se passe ») : sans les conditions acceptées ici, l'espace cliente les demande au
   * retour, avant de s'ouvrir (AccountApp, needsTerms).
   */
  const oauth = (provider: Fournisseur) => {
    if (depart) return;
    setDepart(provider);
    setError(null);
    // navigation complète voulue : la route API redirige vers Google ou Apple
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/api/account/oauth/${provider}?next=/compte${mode === "signup" && terms ? "&cgu=1" : ""}`);
  };

  if (step === "code") {
    return (
      <form className="account-login stack-m" onSubmit={verify} noValidate>
        <p className="t-body" role="status">
          {t.login.codeSent(email)}
        </p>
        {demoCode ? (
          <p className="notice t-note">
            {t.login.demo} <strong className="t-label">{demoCode}</strong>
          </p>
        ) : null}
        <div className="field">
          <label className="field__label" htmlFor="login-code">
            {t.login.code}
          </label>
          <input
            id="login-code"
            name="code"
            className="field__input account-login__code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6,8}"
            maxLength={8}
            required
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, ""));
              effacer("code");
            }}
            aria-invalid={manquants.code || undefined}
            aria-describedby={manquants.code ? "login-code-erreur" : undefined}
            autoFocus
          />
          {manquants.code ? (
            <p id="login-code-erreur" className="field__error">
              {t.login.manquants.code}
            </p>
          ) : null}
        </div>
        {error ? (
          <p className="field__error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="account-login__actions">
          <button type="submit" className="btn btn--solid btn--block" disabled={busy}>
            {t.login.verify}
          </button>
          <button type="button" className="link link--quiet" onClick={() => requestCode()} disabled={busy}>
            {t.login.resend}
          </button>
          <button
            type="button"
            className="link link--quiet"
            onClick={() => {
              setStep("email");
              setCode("");
            }}
          >
            {t.login.change}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="account-login stack-m">
      <div className="segmented" role="radiogroup" aria-label="Connexion ou création de compte">
        {(["login", "signup"] as const).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} className="segmented__item" onClick={() => setMode(m)}>
            {t.login.tabs[m]}
          </button>
        ))}
      </div>
      <p className="t-body">{t.login.intro[mode]}</p>
      <form className="stack-m" onSubmit={requestCode} noValidate>
        <div className="field">
          <label className="field__label" htmlFor="login-email">
            {t.login.email}
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className="field__input"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              effacer("email");
            }}
            aria-invalid={manquants.email || undefined}
            aria-describedby={manquants.email ? "login-email-erreur" : undefined}
          />
          {manquants.email ? (
            <p id="login-email-erreur" className="field__error">
              {t.login.manquants.email}
            </p>
          ) : null}
        </div>
        {mode === "signup" ? (
          <div className="stack">
            <TermsCheckbox
              kind="cgu"
              checked={terms}
              onChange={(v) => {
                setTerms(v);
                effacer("terms");
              }}
              invalid={manquants.terms}
              describedBy={manquants.terms ? "login-terms-erreur" : undefined}
            />
            {manquants.terms ? (
              <p id="login-terms-erreur" className="field__error">
                {t.login.manquants.terms}
              </p>
            ) : null}
            <label className="check t-note">
              <input type="checkbox" name="marketing" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
              <span>{t.login.marketing}</span>
            </label>
          </div>
        ) : null}
        <Turnstile action="login" onToken={setToken} />
        {error ? (
          <p className="field__error" role="alert">
            {error}
          </p>
        ) : null}
        <div>
          <button type="submit" className="btn btn--solid btn--block" disabled={busy}>
            {busy ? t.login.sending : t.login.send}
          </button>
        </div>
      </form>
      {fournisseurs.length ? (
        <>
          <p className="account-login__or t-label" aria-hidden="true">
            {t.login.or}
          </p>
          <div className="account-login__oauth">
            {fournisseurs.map((f) => (
              <button key={f} type="button" className="btn btn--outline" onClick={() => oauth(f)} aria-busy={depart === f || undefined}>
                {depart === f ? t.login.ouverture[f] : t.login[f]}
              </button>
            ))}
          </div>
        </>
      ) : null}
      <p className="t-note">{t.login.noAccount}</p>
    </div>
  );
}
