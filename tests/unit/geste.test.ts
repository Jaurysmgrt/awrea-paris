/**
 * Le geste qui ouvre l'Atelier, nommé comme l'appareil le nomme (lib/auth/geste.ts) : l'empreinte
 * sur Android, Face ID sur iPhone, les deux ailleurs.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { ajoutImpossible, GESTE_INCONNU, gesteDeLAppareil } from "@/lib/auth/geste";

const UA = {
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsung: "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  ipad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

test("l'empreinte sur Android, quel que soit le navigateur", () => {
  assert.equal(gesteDeLAppareil(UA.android), "votre empreinte");
  assert.equal(gesteDeLAppareil(UA.samsung), "votre empreinte");
});

test("Face ID sur iPhone, dans Safari comme dans Chrome", () => {
  assert.equal(gesteDeLAppareil(UA.iphone), "Face ID");
  assert.equal(gesteDeLAppareil(UA.iphoneChrome), "Face ID");
});

test("les deux sur une tablette, un Mac ou un ordinateur, et sans signature connue", () => {
  for (const ua of [UA.ipad, UA.windows, ""]) assert.equal(gesteDeLAppareil(ua), GESTE_INCONNU);
});

test("ajout impossible : le message dit quoi vérifier sur cet appareil", () => {
  assert.match(ajoutImpossible("votre empreinte"), /empreinte et qu’un compte Google/);
  assert.match(ajoutImpossible("Face ID"), /trousseau iCloud/);
  assert.doesNotMatch(ajoutImpossible(GESTE_INCONNU), /Google|iCloud/);
});
