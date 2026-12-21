/**
 * Photos des pièces déposées dans l'Atelier (21/12 : « je veux mettre la photo et ça la met à la
 * bonne dimension, dans une bonne qualité ») : une photo sur fond uni est prolongée de son fond
 * jusqu'au portrait 2:3, sans rien couper ; la galerie de la fiche ne montre jamais deux fois la même
 * photo pour la loupe, et ne laisse jamais une petite photo seule à côté d'un vide.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fondUni, margesPortrait } from "@/lib/commerce/cadrage-photo";
import { disposer } from "@/lib/commerce/galerie";

/** Photo brute RVB de `l` × `h`, remplie de `fond`, avec un rectangle noir au centre. */
function photo(l: number, h: number, fond: [number, number, number], centre = 0.6): Uint8Array {
  const p = new Uint8Array(l * h * 3);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < l; x += 1) {
      const dedans = Math.abs(x - l / 2) < (l * centre) / 2 && Math.abs(y - h / 2) < (h * centre) / 2;
      p.set(dedans ? [10, 10, 10] : fond, (y * l + x) * 3);
    }
  return p;
}

test("un packshot sur fond blanc est reconnu, avec la couleur de son fond", () => {
  assert.deepEqual(fondUni(photo(300, 400, [252, 252, 250]), 300, 400), { r: 252, g: 252, b: 250 });
});

test("une photo dont la pièce touche les bords n'a pas de fond uni : elle est gardée telle quelle", () => {
  // la pièce occupe toute la largeur : les bords gauche et droit sont en partie noirs
  const large = photo(300, 400, [250, 250, 250]);
  for (let y = 100; y < 300; y += 1) for (let x = 0; x < 300; x += 1) large.set([10, 10, 10], (y * 300 + x) * 3);
  assert.equal(fondUni(large, 300, 400), null);
  // un décor en deux tons (mur et sol)
  const decor = photo(300, 400, [200, 200, 200]);
  for (let i = 200 * 300 * 3; i < decor.length; i += 3) decor.set([120, 110, 100], i);
  assert.equal(fondUni(decor, 300, 400), null);
});

test("portrait 2:3 sans rien couper : marges en haut et en bas d'une photo plus large, sur les côtés d'une plus étroite", () => {
  // la photo du body déposée le 21/12 (1086 × 1448, en 3:4)
  const body = margesPortrait(1086, 1448);
  assert.equal(body.left + body.right, 0);
  assert.equal(1448 + body.top + body.bottom, 1629);
  assert.ok(Math.abs(body.top - body.bottom) <= 1);
  // une photo carrée
  const carre = margesPortrait(1200, 1200);
  assert.equal(1200 + carre.top + carre.bottom, 1800);
  // une photo très étroite (écran de téléphone, 9:16)
  const etroite = margesPortrait(900, 1600);
  assert.equal(900 + etroite.left + etroite.right, 1067);
  assert.equal(etroite.top + etroite.bottom, 0);
  // déjà en 2:3 (la robe déposée le 21/12, 842 × 1264) : rien à ajouter
  assert.deepEqual(margesPortrait(842, 1264), { top: 0, bottom: 0, left: 0, right: 0 });
});

const image = (src: string) => ({ src, alt: src, width: 1000, height: 1500 });

test("la photo de la loupe déjà dans la galerie n'est pas montrée deux fois : la loupe se pose sur elle", () => {
  // la fiche du body Aura en ligne le 21/12 : une photo, la photo ajoutée, et la même pour la loupe
  const ajoutee = image("/api/media/3baa897b23174e0893a6856092ac9840");
  const cases = disposer([image("/media/img/aura-1"), ajoutee], { detailImage: ajoutee });
  assert.equal(cases.length, 2);
  assert.deepEqual(
    cases.map((c) => [c.kind, c.loupe]),
    [
      ["image", false],
      ["image", true],
    ],
  );
  // les deux photos ont la même taille, toute la largeur
  assert.ok(cases.every((c) => c.large));
});

test("une photo de détail à part reste à la fin, avec la loupe", () => {
  const cases = disposer([image("/1"), image("/2"), image("/3")], { detailImage: image("/detail") });
  assert.deepEqual(
    cases.map((c) => [c.kind, c.large]),
    [
      ["image", true],
      ["image", false],
      ["image", false],
      ["loupe", true],
    ],
  );
});

test("jamais une petite photo seule sur sa ligne : elle prend toute la largeur", () => {
  const quatre = disposer([image("/1"), image("/2"), image("/3"), image("/4")], {});
  assert.deepEqual(
    quatre.map((c) => c.large),
    [true, false, false, true],
  );
  const deux = disposer([image("/1"), image("/2")], { detailImage: image("/detail") });
  assert.deepEqual(
    deux.map((c) => c.large),
    [true, true, true],
  );
});
