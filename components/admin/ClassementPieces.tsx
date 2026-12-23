"use client";
/**
 * « Quelle pièce fonctionne le mieux » (23/12) : chaque pièce avec ce qu'elle a été regardée, mise au
 * panier et vendue. Un clic sur une colonne range les pièces par ce nombre, et la barre le suit ; au
 * départ, les ventes d'abord, sinon les paniers, sinon les regards.
 */
import { useState } from "react";
import Link from "@/components/ui/Link";
import { useAtelier } from "./AtelierContext";

export interface PieceClassee {
  handle: string;
  title: string;
  /** a quitté le catalogue : son nom reste, sans lien */
  retiree: boolean;
  image: string | null;
  vues: number;
  paniers: number;
  vendues: number;
}
const COLONNES = [
  { cle: "vues", label: "Vues" },
  { cle: "paniers", label: "Panier" },
  { cle: "vendues", label: "Ventes" },
] as const;
type Cle = (typeof COLONNES)[number]["cle"];
/** à égalité, le nombre qui pèse le plus départage */
const POIDS: Cle[] = ["vendues", "paniers", "vues"];

export function ClassementPieces({ pieces }: { pieces: PieceClassee[] }) {
  const atelier = useAtelier();
  const [par, setPar] = useState<Cle>(POIDS.find((c) => pieces.some((p) => p[c] > 0)) ?? "vues");
  const max = Math.max(1, ...pieces.map((p) => p[par]));
  const rangees = [...pieces].sort((a, b) => [par, ...POIDS].reduce((d, c) => d || b[c] - a[c], 0) || a.title.localeCompare(b.title, "fr"));
  return (
    <table className="table classement">
      <thead>
        <tr>
          <th scope="col">Pièce</th>
          {COLONNES.map((c) => (
            <th key={c.cle} scope="col" className="classement__nombre" aria-sort={par === c.cle ? "descending" : undefined}>
              <button type="button" className="classement__tri" aria-pressed={par === c.cle} onClick={() => setPar(c.cle)}>
                {c.label}
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rangees.map((p) => (
          <tr key={p.handle}>
            <th scope="row">
              <span className="classement__piece">
                {/* vignette déjà optimisée par le site (lib/media.ts) */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.image ? <img src={p.image} alt="" width={48} height={64} loading="lazy" className="produits__photo" /> : <span className="produits__photo produits__photo--vide" aria-hidden="true" />}
                <span className="classement__nom">
                  {p.retiree ? <span>{`${p.title}, retirée`}</span> : <Link href={atelier.href(`/catalogue/${p.handle}`)}>{p.title}</Link>}
                  <span className="barre" aria-hidden="true">
                    <span style={{ transform: `scaleX(${p[par] / max})` }} />
                  </span>
                </span>
              </span>
            </th>
            {COLONNES.map((c) => (
              <td key={c.cle} className="classement__nombre" data-choisi={par === c.cle}>
                {p[c.cle].toLocaleString("fr-FR")}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
