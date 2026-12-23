"use client";
/**
 * Connexion à l'Atelier : Face ID ou l'empreinte d'un appareil déjà ajouté (un geste), ou bien
 * adresse e-mail et mot de passe, puis code de l'application d'authentification. Après une entrée
 * par le code, l'Atelier propose d'ajouter Face ID sur cet appareil. Première connexion d'un
 * compte : mot de passe d'installation, choix du mot de passe personnel, QR code à scanner, puis
 * codes de secours.
 */
import { useState } from "react";
import { Turnstile } from "@/components/security/Turnstile";
import { useAtelier } from "./AtelierContext";
import { ajouterCetAppareil, entrerAvecFaceId, useCleIci, useFaceIdPossible, useGeste } from "./FaceId";

type Step = "password" | "setup" | "totp" | "enroll" | "recovery" | "faceid";

/**
 * « Plus tard » vaut une semaine : ensuite, tant que cet appareil entre par le code, l'Atelier repropose
 * Face ID ou l'empreinte. Avant le 23/12, un seul « Plus tard » les cachait pour toujours, et la
 * créatrice tapait son code à chaque fois.
 */
const PROPOSE = "awrea-atelier-faceid";
const SEMAINE = 7 * 24 * 3600_000;
const remisAPlusTard = () => {
  try {
    return Date.now() - Number(localStorage.getItem(PROPOSE)) < SEMAINE;
  } catch {
    return true;
  }
};
const noterPlusTard = () => {
  try {
    localStorage.setItem(PROPOSE, String(Date.now()));
  } catch {
    /* navigation privée : rien à retenir */
  }
};

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const json = res ? await res.json().catch(() => ({})) : {};
  return { ok: Boolean(res?.ok), json };
}

function ErrorLine({ error }: { error: string }) {
  return error ? (
    <p className="field__error" role="alert">
      {error}
    </p>
  ) : null;
}

export function LoginForm({ next }: { next: string }) {
  const { api } = useAtelier();
  const [step, setStep] = useState<Step>("password");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [enroll, setEnroll] = useState<{ svg: string; secret: string } | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const faceIdPossible = useFaceIdPossible();
  // Face ID en premier seulement sur un appareil où il a déjà servi (FaceId.tsx, useCleIci)
  const cleIci = useCleIci();
  // Face ID sur iPhone, l'empreinte sur Android (lib/auth/geste.ts)
  const geste = useGeste();
  const aProposer = () => faceIdPossible && !cleIci && !remisAPlusTard();

  const startEnroll = async () => {
    const res = await fetch(api("/login/enroll")).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok) setEnroll(j);
    else setError(j.error ?? "La double authentification n’a pas pu être préparée.");
  };
  const expired = (message?: string) => message?.startsWith("Session expirée") && setStep("password");

  if (step === "recovery") {
    return (
      <div key="recovery" className="stack-m admin-login__form">
        <h2 className="t-label">Codes de secours</h2>
        <p className="t-body">
          Notez ces huit codes et rangez-les en lieu sûr, dans un gestionnaire de mots de passe ou sur papier. Chacun ouvre l’Atelier une seule fois si votre téléphone n’est pas à
          portée de main. Ils ne seront plus affichés.
        </p>
        <ul className="recovery-codes">
          {codes.map((c) => (
            <li key={c}>
              <code>{c}</code>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn--block" onClick={() => (aProposer() ? setStep("faceid") : (window.location.href = next))}>
          J’ai noté mes codes, entrer
        </button>
      </div>
    );
  }

  // chaque étape a sa clé : React ne recycle jamais un champ d'une étape à l'autre (sans quoi le
  // mot de passe tout juste choisi restait affiché dans le champ du code de l'étape suivante)
  if (step === "setup") {
    return (
      <form
        key="setup"
        className="stack-m admin-login__form"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          // le message de la Maison, jamais la bulle du navigateur (parcours UX du 23/11)
          const choisi = String(f.get("new-password") ?? "");
          if (choisi.length < 12) return setError("Douze caractères au moins : une courte phrase se retient bien.");
          if (choisi !== String(f.get("confirm") ?? "")) return setError("Les deux saisies ne sont pas identiques.");
          setBusy(true);
          setError("");
          const { ok, json } = await post(api("/login/setup"), { password: f.get("new-password"), confirm: f.get("confirm") });
          setBusy(false);
          if (!ok) {
            expired(json.error);
            return setError(json.error ?? "Ce mot de passe n’a pas été accepté.");
          }
          setStep("enroll");
          await startEnroll();
        }}
      >
        <h2 className="t-label">Votre mot de passe</h2>
        <p className="t-body">C’est votre première connexion. Choisissez un mot de passe personnel, d’au moins douze caractères. Une courte phrase se retient mieux qu’un mot compliqué.</p>
        <div className="field">
          <label htmlFor="new-password" className="field__label">
            Nouveau mot de passe
          </label>
          <input id="new-password" name="new-password" type="password" required minLength={12} autoComplete="new-password" className="field__input" />
        </div>
        <div className="field">
          <label htmlFor="confirm" className="field__label">
            Le même, une seconde fois
          </label>
          <input id="confirm" name="confirm" type="password" required minLength={12} autoComplete="new-password" className="field__input" />
        </div>
        <ErrorLine error={error} />
        <button type="submit" className="btn btn--block" disabled={busy}>
          {busy ? "Enregistrement…" : "Enregistrer et continuer"}
        </button>
      </form>
    );
  }

  if (step === "enroll") {
    return (
      <form
        key="enroll"
        className="stack-m admin-login__form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const { ok, json } = await post(api("/login/enroll"), { code: new FormData(e.currentTarget).get("code") });
          setBusy(false);
          if (!ok) {
            expired(json.error);
            return setError(json.error ?? "Code incorrect.");
          }
          setCodes(json.recoveryCodes ?? []);
          setStep("recovery");
        }}
      >
        <h2 className="t-label">Double authentification</h2>
        <p className="t-body">
          L’Atelier demande un second facteur. Scannez ce code avec une application d’authentification, Apple Mots de passe, Google Authenticator ou 1Password, puis saisissez le
          code à six chiffres qu’elle affiche.
        </p>
        {enroll ? (
          <>
            <div className="totp-qr" role="img" aria-label="QR code de configuration de la double authentification" dangerouslySetInnerHTML={{ __html: enroll.svg }} />
            <p className="t-note">
              Ou saisissez la clé à la main <code className="totp-secret">{enroll.secret}</code>
            </p>
          </>
        ) : (
          <p className="t-note">Préparation…</p>
        )}
        <div className="field">
          <label htmlFor="enroll-code" className="field__label">
            Code à six chiffres
          </label>
          <input key="enroll-code" id="enroll-code" name="code" type="text" defaultValue="" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="field__input" />
        </div>
        <ErrorLine error={error} />
        <button type="submit" className="btn btn--block" disabled={busy || !enroll}>
          {busy ? "Vérification…" : "Activer et entrer"}
        </button>
      </form>
    );
  }

  if (step === "faceid") {
    return (
      <div key="faceid" className="stack-m admin-login__form">
        <h2 className="t-label">Entrer plus vite la prochaine fois</h2>
        <p className="t-body t-left">Ajoutez {geste} sur cet appareil : vous entrerez d’un geste, sans mot de passe ni code.</p>
        <ErrorLine error={error} />
        <button
          type="button"
          className="btn btn--block"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            const erreur = await ajouterCetAppareil(api);
            setBusy(false);
            if (erreur) return setError(erreur);
            window.location.href = next;
          }}
        >
          {busy ? "Un instant…" : `Ajouter ${geste}`}
        </button>
        <button
          type="button"
          className="btn btn--link"
          onClick={() => {
            noterPlusTard();
            window.location.href = next;
          }}
        >
          Plus tard
        </button>
      </div>
    );
  }

  if (step === "totp") {
    return (
      <form
        key="totp"
        className="stack-m admin-login__form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const { ok, json } = await post(api("/login/totp"), { code: new FormData(e.currentTarget).get("code") });
          setBusy(false);
          if (ok && aProposer()) setStep("faceid");
          else if (ok) window.location.href = next;
          else {
            setError(json.error ?? "Code incorrect.");
            expired(json.error);
          }
        }}
      >
        <div className="field">
          <label htmlFor="totp" className="field__label">
            Code de l’application d’authentification
          </label>
          <input id="totp" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={12} required className="field__input" autoFocus />
          <p className="field__hint">Six chiffres, ou l’un de vos codes de secours.</p>
        </div>
        <ErrorLine error={error} />
        <button type="submit" className="btn btn--block" disabled={busy}>
          {busy ? "Vérification…" : "Entrer"}
        </button>
      </form>
    );
  }

  const entrerFaceId = async () => {
    setBusy(true);
    setError("");
    const erreur = await entrerAvecFaceId(api);
    if (!erreur) return void (window.location.href = next);
    setBusy(false);
    setError(erreur);
  };

  const formulaire = (
    <form
      className="stack-m admin-login__form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const f = new FormData(e.currentTarget);
        const { ok, json } = await post(api("/login"), { email: f.get("email"), password: f.get("password"), turnstile: f.get("cf-turnstile-response") || undefined });
        setBusy(false);
        if (!ok) return setError(json.error ?? "La connexion n’a pas abouti.");
        if (json.step === "setup") setStep("setup");
        else if (json.step === "enroll") {
          setStep("enroll");
          await startEnroll();
        } else setStep("totp");
      }}
    >
      <div className="field">
        <label htmlFor="email" className="field__label">
          Adresse e-mail
        </label>
        <input id="email" name="email" type="email" required autoComplete="username" className="field__input" />
      </div>
      <div className="field">
        <label htmlFor="pw" className="field__label">
          Mot de passe
        </label>
        <input id="pw" name="password" type="password" required autoComplete="current-password" className="field__input" />
      </div>
      <Turnstile action="atelier" />
      <ErrorLine error={error} />
      <button type="submit" className={faceIdPossible && cleIci ? "btn btn--outline btn--block" : "btn btn--block"} disabled={busy}>
        {busy ? "Connexion…" : "Continuer"}
      </button>
    </form>
  );

  // appareil où Face ID a déjà servi : un geste, l'adresse et le mot de passe en secours
  if (faceIdPossible && cleIci) {
    return (
      <div className="stack-m">
        <div className="stack-s admin-login__form">
          <button type="button" className="btn btn--block" disabled={busy} onClick={entrerFaceId}>
            Entrer avec {geste}
          </button>
          <p className="t-note t-center">ou avec votre adresse et votre mot de passe</p>
        </div>
        {formulaire}
      </div>
    );
  }

  // nouvel appareil : l'adresse et le mot de passe d'abord ; l'Atelier propose l'empreinte ensuite.
  // Face ID reste possible pour une clé déjà enregistrée ailleurs et synchronisée (iCloud, Google).
  return (
    <div className="stack-m">
      {formulaire}
      {faceIdPossible ? (
        <div className="stack-s admin-login__form">
          <button type="button" className="btn btn--link" disabled={busy} onClick={entrerFaceId}>
            Entrer avec {geste}
          </button>
        </div>
      ) : null}
    </div>
  );
}
