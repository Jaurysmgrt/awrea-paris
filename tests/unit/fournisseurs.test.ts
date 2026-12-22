/**
 * Boutons Google et Apple de « Mon compte » (22/12) : montrés seulement quand la connexion est
 * activée dans Supabase. Supabase est simulé, aucun appel ne sort.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fournisseursDe, lecteurFournisseurs } from "@/lib/auth/fournisseurs";

const reponse = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status });

test("seuls Google et Apple réellement activés sont proposés", () => {
  assert.deepEqual(fournisseursDe({ external: { email: true, google: false, apple: false } }), []);
  assert.deepEqual(fournisseursDe({ external: { email: true, google: true, apple: false, github: true } }), ["google"]);
  assert.deepEqual(fournisseursDe({ external: { google: true, apple: true } }), ["google", "apple"]);
  for (const illisible of [null, undefined, "", [], {}, { external: null }, { external: { google: "true" } }]) assert.deepEqual(fournisseursDe(illisible), []);
});

test("la réponse est gardée une minute, puis relue : Google paraît seul une fois activé", async () => {
  let t = 0;
  let google = false;
  const appels: string[] = [];
  const lire = lecteurFournisseurs({
    url: "https://exemple.supabase.co/",
    cle: "publique",
    maintenant: () => t,
    fetch: async (u, init) => {
      appels.push(`${u} ${new Headers(init?.headers).get("apikey")}`);
      return reponse({ external: { google } });
    },
  });
  assert.deepEqual(await lire(), []);
  google = true;
  t = 59_000;
  assert.deepEqual(await lire(), []);
  t = 61_000;
  assert.deepEqual(await lire(), ["google"]);
  assert.deepEqual(appels, Array(2).fill("https://exemple.supabase.co/auth/v1/settings publique"));
});

test("Supabase injoignable, en erreur ou non réglé : aucun bouton, jamais de panne", async () => {
  const avec = (f: typeof fetch) => lecteurFournisseurs({ url: "https://exemple.supabase.co", cle: "publique", fetch: f })();
  assert.deepEqual(await avec(async () => { throw new Error("réseau"); }), []);
  assert.deepEqual(await avec(async () => reponse({ external: { google: true } }, 500)), []);
  assert.deepEqual(await avec(async () => new Response("<html>")), []);
  assert.deepEqual(await lecteurFournisseurs({ url: "", cle: "", fetch: async () => assert.fail("aucun appel attendu") })(), []);
});
