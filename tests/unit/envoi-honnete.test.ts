/**
 * Atelier (demande du 14/12) : sans service d'envoi branché, un e-mail est gardé, jamais annoncé comme
 * parti. Les routes de l'Atelier lisent `envoiBranche()` ou le `delivered` de `sendEmail`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const lire = (f: string) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");

test("l'envoi n'est branché qu'avec Resend et sa clé ; sinon l'Atelier dit « gardé, pas parti »", () => {
  const send = lire("lib/email/send.ts");
  assert.match(send, /envoiBranche = \(\) => providerOf\("email"\) === "resend" && Boolean\(process\.env\.RESEND_API_KEY\)/);
  assert.match(send, /gardé dans E-mails › Envoyés, mais il n’est pas parti\\u00a0: l’envoi des e-mails n’est pas encore branché\./);
});

test("aucune route de l'Atelier n'annonce un envoi sans le vérifier", () => {
  const etape = lire("app/api/gestion/commandes/[number]/route.ts");
  assert.match(etape, /envoiBranche\(\)/);
  assert.match(etape, /mailed: issue === "parti"/);
  const reponse = lire("app/api/gestion/messages/[id]/route.ts");
  assert.match(reponse, /const \{ delivered \} = await sendEmail/);
  assert.match(reponse, /delivered \? `Réponse de la créatrice envoyée/);
  assert.match(lire("lib/agents/actions.ts"), /by: "agent", delivered \}/);
  assert.match(lire("app/gestion/messages/page.tsx"), /delivered === false \? "Réponse gardée, pas encore partie"/);
  for (const f of ["app/api/gestion/lettre/route.ts", "app/api/gestion/retours/[id]/etiquette/route.ts", "app/api/gestion/avis/demande/route.ts"]) assert.match(lire(f), /envoiBranche\(\)/, f);
});
