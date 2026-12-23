"use client";
/**
 * La courbe des visites (Vue d'ensemble et Statistiques, 23/12) : une seule ligne à l'encre, des
 * graduations discrètes, le dernier jour marqué d'un point. Au survol, au doigt ou avec les flèches du
 * clavier, un repère se pose sur le jour le plus proche et dit son nombre ; tous les nombres se lisent
 * aussi dans le tableau replié. Les jours d'avant le premier comptage restent vides, jamais à zéro.
 * Aucune bibliothèque : le tracé est calculé par lib/analytics/periodes.ts.
 */
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { graduations, trace, type PointDeCourbe } from "@/lib/analytics/periodes";

const LARGEUR = 1000;
const HAUTEUR = 100;
const REPERES = 4;

const dateDe = (jour: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...options }).format(new Date(`${jour}T12:00:00Z`));
const FORMATS = {
  jour: { court: { day: "numeric", month: "short" }, long: { weekday: "long", day: "numeric", month: "long", year: "numeric" } },
  mois: { court: { month: "short" }, long: { month: "long", year: "numeric" } },
} as const;
const visites = (n: number) => `${n.toLocaleString("fr-FR")}\u00a0visite${n > 1 ? "s" : ""}`;

/** `aujourdhui` : le dernier point est le jour en cours */
export function CourbeVisites({ points, pas = "jour", aujourdhui, tableau }: { points: PointDeCourbe[]; pas?: "jour" | "mois"; aujourdhui?: boolean; tableau?: boolean }) {
  const [lu, setLu] = useState<number | null>(null);
  const mesures = points.flatMap((p, i) => (p.valeur === null ? [] : [{ ...p, valeur: p.valeur, i }]));
  if (!mesures.length) return <p className="t-note">Aucune visite comptée ici. La courbe se dessine dès la première.</p>;
  const court = (jour: string) => dateDe(jour, FORMATS[pas].court);
  const long = (jour: string) => dateDe(jour, FORMATS[pas].long);

  const paliers = graduations(Math.max(...mesures.map((p) => p.valeur)));
  const haut = paliers.at(-1)!;
  const gauche = (i: number) => (i / (points.length - 1)) * 100;
  const bas = (v: number) => (v / haut) * 100;
  const ligne = trace(mesures.map((p) => [(gauche(p.i) / 100) * LARGEUR, HAUTEUR - bas(p.valeur)]));
  const x = (p: { i: number }) => (gauche(p.i) / 100) * LARGEUR;
  const dernier = mesures.at(-1)!;
  const choisi = lu === null ? null : (mesures.find((p) => p.i === lu) ?? null);
  const montre = choisi ?? dernier;

  const lePlusProche = (e: PointerEvent<HTMLDivElement>) => {
    const zone = e.currentTarget.getBoundingClientRect();
    const i = ((e.clientX - zone.left) / zone.width) * (points.length - 1);
    setLu(mesures.reduce((a, b) => (Math.abs(b.i - i) < Math.abs(a.i - i) ? b : a)).i);
  };
  const auClavier = (e: KeyboardEvent) => {
    const pas = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!pas) return;
    e.preventDefault();
    setLu(Math.min(Math.max(montre.i + pas, mesures[0].i), dernier.i));
  };

  return (
    <div className="courbe">
      <div
        className="courbe__cadre"
        role="group"
        tabIndex={0}
        aria-label={`Visites par ${pas}, de ${long(points[0].jour)} à ${long(points.at(-1)!.jour)}. Flèches gauche et droite pour lire chaque ${pas}.`}
        onKeyDown={auClavier}
        onBlur={() => setLu(null)}
      >
        <div className="courbe__zone" onPointerMove={lePlusProche} onPointerDown={lePlusProche} onPointerLeave={() => setLu(null)}>
          {paliers.map((v) => (
            <span key={v} className="courbe__palier" style={{ bottom: `${bas(v)}%` }} aria-hidden="true">
              {v.toLocaleString("fr-FR")}
            </span>
          ))}
          <svg className="courbe__trace" viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
            {ligne ? (
              <>
                <path className="courbe__aire" d={`${ligne}V${HAUTEUR}H${x(mesures[0])}Z`} />
                <path className="courbe__ligne" d={ligne} vectorEffect="non-scaling-stroke" />
              </>
            ) : null}
          </svg>
          {choisi ? <span className="courbe__repere" style={{ left: `${gauche(choisi.i)}%` }} aria-hidden="true" /> : null}
          <span className="courbe__point" style={{ left: `${gauche(montre.i)}%`, bottom: `${bas(montre.valeur)}%` }} aria-hidden="true" />
          <p className="courbe__bulle" data-visible={Boolean(choisi)} data-bord={gauche(montre.i) < 20 ? "gauche" : gauche(montre.i) > 80 ? "droite" : undefined} style={{ left: `${gauche(montre.i)}%` }} role="status">
            {choisi ? (
              <>
                <strong>{visites(choisi.valeur)}</strong> <span>{long(choisi.jour)}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="courbe__jours" aria-hidden="true">
          {Array.from({ length: REPERES }, (_, k) => points[Math.round((k / (REPERES - 1)) * (points.length - 1))]).map((p, k) => (
            <span key={p.jour}>{aujourdhui && k === REPERES - 1 ? "Aujourd’hui" : court(p.jour)}</span>
          ))}
        </div>
      </div>
      {tableau ? (
        <details className="replie">
          <summary>{pas === "mois" ? "Les nombres, mois par mois" : "Les nombres, jour par jour"}</summary>
          <div className="table-scroll" tabIndex={0} role="region" aria-label={`Visites par ${pas}`}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{pas === "mois" ? "Mois" : "Jour"}</th>
                  <th scope="col" className="table__nombre">
                    Visites
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...mesures].reverse().map((p) => (
                  <tr key={p.jour}>
                    <th scope="row">{long(p.jour)}</th>
                    <td className="table__nombre">{p.valeur.toLocaleString("fr-FR")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </div>
  );
}
