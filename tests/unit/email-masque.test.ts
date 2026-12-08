/** L'historique des e-mails envoyés ne garde ni code de connexion ni jeton de lien (07/12). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { masquerSecrets } from "@/lib/email/masque";

test("les jetons des liens sont masqués, le reste du lien reste lisible", () => {
  const jeton = "eyJuIjoiQVctMTIzIiwiZSI6ImFiYyIsImV4cCI6MX0.c2lnbmF0dXJlLWxvbmd1ZQ";
  const html = `<a href="https://www.exemple.fr/suivi/AW-123?t=${encodeURIComponent(jeton)}">Suivre</a> <a href="/lettres/desinscription?a=1&amp;jeton=${jeton}">Se désinscrire</a>`;
  const r = masquerSecrets(html, "commande");
  assert.ok(!r.includes(jeton));
  assert.ok(r.includes("/suivi/AW-123?t=…"));
  assert.ok(r.includes("&amp;jeton=…"));
  assert.ok(r.includes("?a=1"));
});

test("le code de connexion d'une cliente n'est jamais gardé", () => {
  const r = masquerSecrets("Voici votre code pour accéder à votre compte Awrea Paris : 042917.", "login-code");
  assert.ok(!r.includes("042917"));
  assert.ok(r.includes("••••••"));
});

test("les chiffres des autres e-mails restent (numéros de commande, montants)", () => {
  assert.equal(masquerSecrets("Commande 123456 : 240 €", "commande"), "Commande 123456 : 240 €");
});
