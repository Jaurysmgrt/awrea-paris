"use client";
/**
 * Face ID ou l'empreinte pour entrer dans l'Atelier (clés d'accès, lib/auth/passkeys.ts) : la
 * détection de l'appareil, l'ajout de cet appareil, et la liste des appareils dans les Réglages.
 */
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { ajoutImpossible, GESTE_INCONNU, gesteDeLAppareil, type Geste } from "@/lib/auth/geste";
import { useAtelier } from "./AtelierContext";
import { useConfirmation } from "./Confirmation";

const rien = () => () => {};

/** L'appareil sait-il utiliser Face ID, l'empreinte ou son code ? (faux au rendu serveur) */
export function useFaceIdPossible(): boolean {
  return useSyncExternalStore(rien, () => browserSupportsWebAuthn(), () => false);
}

/** Face ID sur iPhone, l'empreinte sur Android, les deux ailleurs (lib/auth/geste.ts). */
export function useGeste(): Geste {
  return useSyncExternalStore(rien, () => gesteDeLAppareil(navigator.userAgent), () => GESTE_INCONNU);
}

/**
 * Cet appareil a-t-il déjà ouvert l'Atelier avec Face ID ou l'empreinte (ou ajouté sa clé) ? Retenu
 * dans ce navigateur seulement, sans rien de secret : la page de connexion ne met en avant Face ID
 * que là où il sert. Ailleurs, l'adresse et le mot de passe passent d'abord, et Android ou iOS
 * n'affichent plus « Aucune clé d'accès disponible » à la première visite d'un nouveau téléphone.
 */
const CLE_ICI = "awrea-atelier-cle";
const CHANGE = "awrea-atelier-cle";
function noterCleIci(oui: boolean) {
  try {
    if (oui) localStorage.setItem(CLE_ICI, "1");
    else localStorage.removeItem(CLE_ICI);
  } catch {
    /* navigation privée : rien à retenir */
  }
  window.dispatchEvent(new Event(CHANGE));
}
function abonner(rappel: () => void) {
  window.addEventListener("storage", rappel);
  window.addEventListener(CHANGE, rappel);
  return () => {
    window.removeEventListener("storage", rappel);
    window.removeEventListener(CHANGE, rappel);
  };
}
export function useCleIci(): boolean {
  return useSyncExternalStore(
    abonner,
    () => {
      try {
        return localStorage.getItem(CLE_ICI) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );
}

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const json = res ? await res.json().catch(() => ({})) : {};
  return { ok: Boolean(res?.ok), json };
}

const ANNULE = "Face ID ou l’empreinte n’a pas ouvert l’Atelier. Première fois sur cet appareil ? Entrez avec votre adresse et votre mot de passe : l’Atelier vous proposera ensuite d’ajouter l’empreinte.";

/** Connexion : renvoie null si l'Atelier est ouvert, sinon le message à afficher. */
export async function entrerAvecFaceId(api: (p: string) => string): Promise<string | null> {
  const o = await post(api("/login/passkey/options"), {});
  if (!o.ok) return o.json.error ?? "L’entrée d’un geste n’est pas disponible pour le moment.";
  let reponse: unknown;
  try {
    reponse = await startAuthentication({ optionsJSON: o.json });
  } catch {
    return ANNULE;
  }
  const v = await post(api("/login/passkey"), reponse);
  // une clé refusée (retirée, compte retiré) : l'adresse et le mot de passe repassent d'abord
  noterCleIci(v.ok);
  return v.ok ? null : (v.json.error ?? "L’appareil n’a pas pu vous reconnaître.");
}

/** Ajout de cet appareil (session ouverte) : renvoie null si c'est fait, sinon le message. */
export async function ajouterCetAppareil(api: (p: string) => string): Promise<string | null> {
  const o = await post(api("/securite/passkey/options"), {});
  if (!o.ok) return o.json.error ?? "L’ajout n’a pas pu commencer.";
  let reponse: unknown;
  try {
    reponse = await startRegistration({ optionsJSON: o.json });
  } catch (e) {
    if (e instanceof Error && e.name === "InvalidStateError") {
      noterCleIci(true);
      return "Cet appareil ouvre déjà l’Atelier d’un geste.";
    }
    return ajoutImpossible(gesteDeLAppareil(navigator.userAgent));
  }
  const v = await post(api("/securite/passkey"), reponse);
  if (v.ok) noterCleIci(true);
  return v.ok ? null : (v.json.error ?? "La clé n’a pas pu être enregistrée.");
}

const date = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }).format(new Date(iso));

/** Réglages › Face ID et empreinte : les appareils qui ouvrent l'Atelier d'un geste, en ajouter, en retirer. */
export function FaceIdManager({ cles }: { cles: { id: string; label: string; createdAt: string; lastUsedAt?: string }[] }) {
  const atelier = useAtelier();
  const router = useRouter();
  const possible = useFaceIdPossible();
  const geste = useGeste();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const { confirmer, fenetre } = useConfirmation();
  return (
    <div className="stack-m">
      {fenetre}
      {cles.length ? (
        <ul className="faceid-cles">
          {cles.map((c) => (
            <li key={c.id} className="faceid-cle">
              <span className="t-body t-left">{c.label}</span>
              <span className="t-note t-left">
                Ajouté le {date(c.createdAt)}
                {c.lastUsedAt ? ` · dernière entrée le ${date(c.lastUsedAt)}` : ""}
              </span>
              <button
                type="button"
                className="btn btn--link"
                disabled={busy}
                onClick={async () => {
                  if (!(await confirmer(`Retirer l’appareil « ${c.label} » ? Il devra de nouveau entrer avec le mot de passe et le code.`, "Retirer cet appareil"))) return;
                  setBusy(true);
                  const r = await post(atelier.api("/securite/passkey/retirer"), { id: c.id });
                  setBusy(false);
                  setMessage(r.ok ? { ok: true, texte: "Retiré." } : { ok: false, texte: r.json.error ?? "Le retrait n’a pas abouti." });
                  router.refresh();
                }}
              >
                Retirer
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="t-note t-left">Aucun appareil pour l’instant : vous entrez avec votre mot de passe et le code de l’application.</p>
      )}
      {possible ? (
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setMessage(null);
            const erreur = await ajouterCetAppareil(atelier.api);
            setBusy(false);
            setMessage(erreur ? { ok: false, texte: erreur } : { ok: true, texte: `C’est fait : la prochaine fois, entrez avec ${geste}.` });
            router.refresh();
          }}
        >
          {busy ? "Un instant…" : `Ajouter ${geste} sur cet appareil`}
        </button>
      ) : (
        <p className="t-note t-left">Ce navigateur ne sait pas utiliser Face ID ou l’empreinte : ouvrez l’Atelier dans Safari ou Chrome, sur votre téléphone ou votre ordinateur.</p>
      )}
      {message ? (
        <p className={message.ok ? "t-note t-left" : "field__error"} role={message.ok ? "status" : "alert"}>
          {message.texte}
        </p>
      ) : null}
      <div className="stack-s">
        <h3 className="t-label">Sur un autre téléphone, une tablette ou un ordinateur</h3>
        <ol className="application-etapes t-body t-left">
          <li>Ouvrez sur cet appareil l’adresse secrète de l’Atelier, dans Chrome sur Android ou dans Safari sur iPhone et iPad.</li>
          <li>Entrez une fois avec votre adresse, votre mot de passe et le code à six chiffres.</li>
          <li>L’Atelier vous propose alors d’ajouter l’empreinte ou Face ID : acceptez. Les fois suivantes, un geste suffit.</li>
        </ol>
        <p className="t-note t-left">
          Un iPad ou un Mac liés au même compte Apple que votre iPhone, avec le trousseau iCloud activé, reçoivent votre clé tout seuls : touchez directement « Entrer avec Face ID
          ou l’empreinte ». De même entre appareils Android liés au même compte Google. Chaque appareil ajouté ici vous est signalé par e-mail.
        </p>
      </div>
    </div>
  );
}
