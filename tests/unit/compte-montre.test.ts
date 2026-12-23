/** Cliente connectée dans l'en-tête (23/12) : son prénom, et rien tant que son compte n'est pas créé. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { compteAMontrer } from "@/lib/customers/compte-montre";

test("le prénom de la cliente, seulement une fois son compte créé", () => {
  assert.deepEqual(compteAMontrer({ firstName: " Claire ", termsAcceptedAt: "2026-12-23T08:00:00Z" }), { prenom: "Claire" });
  assert.deepEqual(compteAMontrer({ firstName: null, termsAcceptedAt: "2026-12-23T08:00:00Z" }), { prenom: null });
  assert.deepEqual(compteAMontrer({ firstName: "  ", termsAcceptedAt: "2026-12-23T08:00:00Z" }), { prenom: null });
  assert.equal(compteAMontrer({ firstName: "Claire", termsAcceptedAt: null }), null);
  assert.equal(compteAMontrer(null), null);
});
