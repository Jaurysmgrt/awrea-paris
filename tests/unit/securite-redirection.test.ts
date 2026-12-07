/** Failles relevées par l'attaquant éthique le 07/12 : retour après connexion, adresse IP, essais de code. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { cheminInterne } from "@/lib/security/redirect";
import { clientIp, empreinte } from "@/lib/security/client";

test("le retour après connexion reste toujours sur le site", () => {
  for (const mauvais of ["//exemple.com", "/\\exemple.com", "/\\/exemple.com", "https://exemple.com", "exemple.com", "javascript:alert(1)", "/%0d%0aSet-Cookie:x", "/\texemple", "", null, undefined]) {
    const r = cheminInterne(mauvais as string | null | undefined);
    assert.ok(r.startsWith("/") && !r.startsWith("//") && !r.includes("\\"), `${String(mauvais)} → ${r}`);
    assert.ok(!r.includes("exemple.com") || r.startsWith("/%"), `${String(mauvais)} → ${r}`);
  }
  assert.equal(cheminInterne("//exemple.com"), "/compte");
  assert.equal(cheminInterne("/\\exemple.com"), "/compte");
  assert.equal(cheminInterne("https://exemple.com/compte"), "/compte");
});

test("une page du site est gardée telle quelle, avec sa requête et son fragment", () => {
  assert.equal(cheminInterne("/compte/commandes?tri=date#AW-12"), "/compte/commandes?tri=date#AW-12");
  assert.equal(cheminInterne("/panier"), "/panier");
  assert.equal(cheminInterne("/../compte"), "/compte");
  assert.equal(cheminInterne(null, "/boutique"), "/boutique");
});

test("sur Vercel, l'adresse IP annoncée par le visiteur est ignorée", () => {
  const avant = process.env.VERCEL;
  try {
    process.env.VERCEL = "1";
    const r = new Request("https://awrea.test/", { headers: { "x-forwarded-for": "1.2.3.4", "x-vercel-forwarded-for": "9.9.9.9", "x-real-ip": "9.9.9.9" } });
    assert.equal(clientIp(r), "9.9.9.9");
    assert.equal(clientIp(new Request("https://awrea.test/", { headers: { "x-forwarded-for": "1.2.3.4" } })), "inconnue");
    delete process.env.VERCEL;
    assert.equal(clientIp(new Request("http://localhost/", { headers: { "x-forwarded-for": "10.0.0.1, 1.1.1.1" } })), "10.0.0.1");
  } finally {
    if (avant === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = avant;
  }
});

test("les essais de code sont comptés par adresse e-mail sans la garder en clair", async () => {
  const a = await empreinte("Camille@Exemple.fr ");
  assert.equal(a, await empreinte("camille@exemple.fr"));
  assert.notEqual(a, await empreinte("autre@exemple.fr"));
  assert.match(a, /^[0-9a-f]{24}$/);
  assert.ok(!a.includes("camille"));
});
