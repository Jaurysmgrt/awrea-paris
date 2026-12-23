"use client";
/**
 * « Des notifications qui arrivent directement, comme un message, quand une cliente a fait un achat »
 * (23/12) : la Vue d'ensemble propose de les recevoir sur cet appareil, en un geste. Elle disparaît une
 * fois acceptée ou remise à plus tard ; les réglages restent dans Réglages, Application.
 */
import { useEffect, useState } from "react";
import Link from "@/components/ui/Link";
import { useAtelier } from "./AtelierContext";
import { abonnementIci, abonnerIci, useEnvironnement } from "./notifications";

const PLUS_TARD = "awrea-atelier-notifications";

export function InvitationNotifications({ clePublique }: { clePublique: string }) {
  const atelier = useAtelier();
  const env = useEnvironnement();
  const [etat, setEtat] = useState<"inconnu" | "a-proposer" | "recues" | "masquee">("inconnu");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let vivant = true;
    (async () => {
      let remise: string | null = null;
      try {
        remise = localStorage.getItem(PLUS_TARD);
      } catch {}
      const sub = remise ? null : await abonnementIci(atelier.base);
      if (vivant) setEtat(remise || sub ? "masquee" : "a-proposer");
    })();
    return () => {
      vivant = false;
    };
  }, [atelier.base]);

  // sur l'iPhone, elles n'arrivent que dans l'application installée ; ailleurs, le navigateur suffit
  const aInstaller = env.plateforme === "ios" && !env.installee;
  if (etat === "inconnu" || etat === "masquee" || (!env.push && !aInstaller) || (env.permission === "denied" && etat !== "recues" && !erreur)) return null;
  if (etat === "recues")
    return (
      <section className="panel invitation" aria-label="Notifications">
        <p role="status">C’est fait : cet appareil vous prévient à chaque commande et à chaque nouveau compte.</p>
      </section>
    );

  const activer = async () => {
    setOccupe(true);
    setErreur(null);
    try {
      await abonnerIci(atelier, clePublique);
      setEtat("recues");
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La demande n’a pas abouti. Réessayez.");
    } finally {
      setOccupe(false);
    }
  };
  const plusTard = () => {
    try {
      localStorage.setItem(PLUS_TARD, "1");
    } catch {}
    setEtat("masquee");
  };

  return (
    <section className="panel invitation" aria-labelledby="invitation-title">
      <div className="invitation__texte">
        <h2 id="invitation-title" className="t-h3">
          Une notification à chaque commande
        </h2>
        <p className="t-note">{aInstaller ? "Sur l’iPhone, ajoutez d’abord l’Atelier à l’écran d’accueil : deux gestes, expliqués à la page suivante." : "Elle arrive sur cet appareil comme un message, même quand l’Atelier est fermé. Pareil pour chaque nouveau compte."}</p>
        {erreur ? (
          <p role="alert" className="field__error">
            {erreur}
          </p>
        ) : null}
      </div>
      <div className="admin-actions">
        {aInstaller ? (
          <Link href={atelier.href("/application")} className="btn">
            Voir comment faire
          </Link>
        ) : (
          <button type="button" className="btn" onClick={activer} disabled={occupe}>
            Recevoir les notifications
          </button>
        )}
        <button type="button" className="btn btn--link" onClick={plusTard} disabled={occupe}>
          Plus tard
        </button>
      </div>
    </section>
  );
}
