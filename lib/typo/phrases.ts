/**
 * Coupe un texte après sa `phrases`-ième phrase, pour montrer un début qui finit sur une phrase
 * entière (components/ui/Repli.tsx). Renvoie [début, suite] ; la suite garde son espace de tête et
 * reste vide quand le texte est plus court.
 */
export function couperPhrases(texte: string, phrases: number): [string, string] {
  const fin = /[.?!…»](?=\s+\S)/g;
  let n = 0;
  for (let m = fin.exec(texte); m; m = fin.exec(texte)) {
    if (++n === phrases) return [texte.slice(0, m.index + 1), texte.slice(m.index + 1)];
  }
  return [texte, ""];
}
