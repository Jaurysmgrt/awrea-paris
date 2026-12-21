/**
 * Mode essai des e-mails (demande du 21/12 : « on peut pas déjà connecter tout ça pour faire des
 * tests ») : sans nom de domaine, Resend n'envoie qu'à l'adresse de son compte, depuis
 * onboarding@resend.dev. Seuls les essais de l'Atelier partent ; le reste est gardé, jamais refusé
 * au milieu d'une commande ou d'un formulaire.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

process.chdir(mkdtempSync(path.join(tmpdir(), "awrea-essai-")));
delete process.env.EMAIL_PROVIDER;
process.env.RESEND_API_KEY = "re_cle_factice_pour_le_test";
process.env.EMAIL_FROM = "Awrea Paris <onboarding@resend.dev>";

const appels: { to: string[] }[] = [];
let statut = 200;
globalThis.fetch = (async (_url: string, init: { body: string }) => {
  appels.push(JSON.parse(init.body));
  return new Response(JSON.stringify(statut === 200 ? { id: "re_123" } : { message: "refus" }), { status: statut });
}) as typeof fetch;

const { sendEmail, modeEssai, envoiBranche, ESSAI_REFUSE } = await import("@/lib/email/send");
const { kv } = await import("@/lib/store");

const mail = (tag: string) => ({ to: "createrice@exemple.fr", subject: "Essai", html: "<p>Bonjour</p>", text: "Bonjour", tag });

test("avec l'adresse d'essai de Resend, le mode essai est actif et l'Atelier ne dit jamais « envoyé à toutes »", () => {
  assert.equal(modeEssai(), true);
  assert.equal(envoiBranche(), false);
});

test("un essai de l'Atelier part vraiment", async () => {
  for (const tag of ["essai", "lettre-essai", "parcours-essai"]) {
    appels.length = 0;
    const r = await sendEmail(mail(tag));
    assert.equal(r.delivered, true, tag);
    assert.equal(appels.length, 1, tag);
  }
});

test("un e-mail aux clientes est gardé, sans appel à Resend ni erreur", async () => {
  appels.length = 0;
  for (const tag of ["commande", "contact", "securite", "newsletter", "avant-premiere-inscription"]) {
    const r = await sendEmail({ ...mail(tag), to: "cliente@exemple.fr" });
    assert.equal(r.delivered, false, tag);
  }
  assert.equal(appels.length, 0);
  const boite = await kv.list<{ delivered: boolean; to: string }>("email:outbox", 10);
  assert.ok(boite.some((m) => m.to === "cliente@exemple.fr" && m.delivered === false));
});

test("un essai refusé par Resend le dit en clair", async () => {
  statut = 403;
  await assert.rejects(sendEmail(mail("essai")), (e: Error) => e.message === ESSAI_REFUSE);
  statut = 200;
});
