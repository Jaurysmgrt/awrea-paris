/**
 * Photo manquée, photo redemandée (22/12, trois cases vides dans Safari) : la nouvelle adresse porte un
 * numéro d'essai, garde la taille demandée, et ne touche jamais à l'adresse d'un autre site.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { adresseReprise, srcSetReprise } from "@/lib/media";

test("une photo du site reçoit un numéro d'essai, remplacé à l'essai suivant", () => {
  assert.equal(adresseReprise("/media/img/aura-1.webp", 1), "/media/img/aura-1.webp?essai=1");
  assert.equal(adresseReprise("/media/img/aura-1.webp?essai=1", 2), "/media/img/aura-1.webp?essai=2");
  assert.equal(adresseReprise("/api/media/abc123?l=960", 1), "/api/media/abc123?l=960&essai=1");
});

test("une adresse extérieure ou intégrée reste exacte", () => {
  for (const src of ["https://scontent.cdninstagram.com/p.jpg?sig=a%2Fb", "//cdn.exemple.fr/p.jpg", "data:image/gif;base64,R0lGODlhAQAB"]) assert.equal(adresseReprise(src, 3), src);
});

test("toutes les tailles d'un srcset sont redemandées, chacune avec sa largeur", () => {
  assert.equal(srcSetReprise("/media/img/aura-1-480.webp 480w, /media/img/aura-1.webp 1536w", 2), "/media/img/aura-1-480.webp?essai=2 480w, /media/img/aura-1.webp?essai=2 1536w");
  assert.equal(srcSetReprise("/api/media/abc123?l=960 960w, /api/media/abc123 1086w", 1), "/api/media/abc123?l=960&essai=1 960w, /api/media/abc123?essai=1 1086w");
});
