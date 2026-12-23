"use client";
/**
 * Choix de la période des statistiques (23/12, « je le trouve pas intuitif, il manque un truc pour changer
 * l'année, et faut que ça mette à jour ») : la semaine, le mois ou l'année, puis des flèches pour avancer
 * ou reculer, et deux listes pour aller droit à un mois ou à une année. Le choix change sous le doigt ;
 * les chiffres en dessous s'estompent, puis reviennent à jour. L'adresse garde le choix (?vue=…&le=…).
 */
import { useOptimistic, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Chevron } from "@/components/ui/Chevron";
import { VUES, anneesComptees, dateDe, moisDe, plageDe, plageEnMots, voisines, type Vue } from "@/lib/analytics/periodes";
import { useAtelier } from "./AtelierContext";

export function ChoixPeriode({ vue, le, aujourdhui, children }: { vue: Vue; le: string; aujourdhui: string; children: ReactNode }) {
  const atelier = useAtelier();
  const router = useRouter();
  const [enAttente, demarrer] = useTransition();
  const [choix, choisir] = useOptimistic({ vue, le });
  const plage = plageDe(choix, aujourdhui);
  const { jours } = plage;
  const { avant, apres } = voisines(plage);
  const fin = jours.at(-1)! < aujourdhui ? jours.at(-1)! : aujourdhui;
  const titre = plageEnMots(plage);

  const aller = (suivant: { vue?: Vue; le: string }) =>
    demarrer(() => {
      const nouveau = { ...choix, ...suivant };
      choisir(nouveau);
      router.push(atelier.href(`/statistiques?vue=${nouveau.vue}&le=${nouveau.le}`), { scroll: false });
    });
  const fleche = (sens: "avant" | "apres", jour: string | null) => (
    <button
      type="button"
      className={`icon-btn periode__fleche periode__fleche--${sens}`}
      aria-label={jour ? `${sens === "avant" ? "Reculer" : "Avancer"} : ${plageEnMots(plageDe({ vue: choix.vue, le: jour }, aujourdhui))}` : sens === "avant" ? "Rien avant" : "Rien après"}
      disabled={!jour}
      onClick={() => jour && aller({ le: jour })}
    >
      <Chevron />
    </button>
  );
  const liste = (nom: string, valeur: string, options: { jour: string; label: string }[]) => (
    <label className="periode__liste">
      <span className="sr-only">{nom}</span>
      <select value={valeur} onChange={(e) => aller({ le: e.currentTarget.value })}>
        {options.map((o) => (
          <option key={o.jour} value={o.jour}>
            {o.label}
          </option>
        ))}
      </select>
      <Chevron />
    </label>
  );

  // changer d'année garde le mois regardé, ou le dernier déjà venu
  const memeMois = (annee: number) => {
    const jour = `${annee}${jours[0].slice(4, 8)}01`;
    return jour > aujourdhui ? moisDe(aujourdhui, aujourdhui).at(-1)! : jour;
  };
  const annees = anneesComptees(aujourdhui).map((a) => ({ jour: memeMois(a), label: String(a) }));

  return (
    <>
      <div className="periode">
        <div className="periode__vues" role="group" aria-label="Regarder par">
          {VUES.map((v) => (
            <button key={v.id} type="button" className="periode__vue" aria-pressed={v.id === choix.vue} onClick={() => aller({ vue: v.id, le: fin })}>
              {v.label}
            </button>
          ))}
        </div>
        <div className="periode__date" role="group" aria-label="Période">
          {fleche("avant", avant)}
          <div className="periode__choix">
            {choix.vue === "semaine" ? (
              <span className="periode__texte">{titre}</span>
            ) : (
              <>
                {choix.vue === "mois" ? liste("Mois", `${jours[0].slice(0, 7)}-01`, moisDe(jours[0], aujourdhui).map((jour) => ({ jour, label: dateDe(jour, { month: "long" }) }))) : null}
                {liste("Année", memeMois(Number(jours[0].slice(0, 4))), annees)}
              </>
            )}
          </div>
          {fleche("apres", apres)}
        </div>
        {jours.includes(aujourdhui) ? null : (
          <button type="button" className="text-link periode__retour" onClick={() => aller({ le: aujourdhui })}>
            {VUES.find((v) => v.id === choix.vue)!.maintenant}
          </button>
        )}
        <p className="sr-only" role="status">
          {enAttente ? "" : `Chiffres : ${titre}`}
        </p>
      </div>
      <div className="stack-l periode__chiffres" aria-busy={enAttente}>
        {children}
      </div>
    </>
  );
}
