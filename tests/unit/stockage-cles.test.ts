/**
 * Une clé du stockage se lit comme elle s'écrit : une liste (kv.push) avec kv.list, une valeur
 * (kv.set) avec kv.get. Le fichier local accepte les deux ; la vraie base (Upstash) refuse
 * (« KV GET : 400 ») : le contrôle d'écriture échouait ainsi chaque nuit en ligne, tests verts (22/12).
 * Contrôle du code source pour les clés écrites en clair ou dans une constante.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const FAMILLE: Record<string, "valeur" | "liste"> = { get: "valeur", set: "valeur", incr: "valeur", peek: "valeur", next: "valeur", prendre: "valeur", push: "liste", list: "liste" };

export function clesMelangees(sources: Record<string, string>): string[] {
  const constantes = new Map<string, string>();
  const partagees = new Map<string, Set<string>>();
  for (const [f, t] of Object.entries(sources))
    for (const m of t.matchAll(/(export )?const (\w+)(?:: string)? = "([^"]+)"/g)) {
      constantes.set(`${f}:${m[2]}`, m[3]);
      if (m[1]) partagees.set(m[2], (partagees.get(m[2]) ?? new Set()).add(m[3]));
    }
  const usages = new Map<string, Map<string, string[]>>();
  for (const [f, t] of Object.entries(sources))
    for (const m of t.matchAll(/\bkv\s*\.(get|set|push|list|incr|peek|next|prendre)\s*(?:<[^()]*>)?\(\s*(?:"([^"]+)"|(\w+)\b(?![.(]))/g)) {
      const valeurs = m[3] ? partagees.get(m[3]) : undefined;
      const cle = m[2] ?? constantes.get(`${f}:${m[3]}`) ?? (valeurs?.size === 1 ? [...valeurs][0] : undefined);
      if (!cle) continue;
      const parFamille = usages.get(cle) ?? new Map<string, string[]>();
      parFamille.set(FAMILLE[m[1]], [...(parFamille.get(FAMILLE[m[1]]) ?? []), `${f} (kv.${m[1]})`]);
      usages.set(cle, parFamille);
    }
  return [...usages].filter(([, p]) => p.size > 1).map(([cle, p]) => `${cle} : ${[...p].map(([famille, ou]) => `${famille} dans ${ou.join(", ")}`).join(" ; ")}`);
}

const racine = path.resolve(import.meta.dirname, "..", "..");
const sources = Object.fromEntries(
  ["app", "lib"].flatMap((d) =>
    readdirSync(path.join(racine, d), { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f))
      .map((f) => [path.join(d, f), readFileSync(path.join(racine, d, f), "utf8")]),
  ),
);

test("le contrôle voit une liste lue comme une valeur", () => {
  const vus = clesMelangees({ "a.ts": 'export const CLE = "brouillons";\nawait kv.push(CLE, x, 200);', "b.ts": 'const d = (await kv.get<{ t: string }[]>("brouillons")) ?? [];' });
  assert.equal(vus.length, 1);
});

test("chaque clé du stockage se lit comme elle s'écrit", () => {
  assert.deepEqual(clesMelangees(sources), []);
});
