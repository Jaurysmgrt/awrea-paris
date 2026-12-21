/**
 * Envoi des e-mails du site (commandes, comptes, rendez-vous, retours, lettres).
 * Pilote Resend (RESEND_API_KEY, interrupteur EMAIL_PROVIDER). Sans clé, les e-mails sont journalisés et conservés
 * dans la boîte « outbox » visible dans le tableau de bord Atelier. Sans nom de domaine (EMAIL_FROM en
 * …@resend.dev), mode essai : seuls les essais de l'Atelier partent (modeEssai).
 */
import { kv } from "@/lib/store";
import { identity } from "@/content/brand/identity";
import { providerOf } from "@/lib/config/providers";
import { masquerSecrets } from "@/lib/email/masque";
import { ESSAI_REFUSE, modeEssai, partVraiment } from "@/lib/email/mode-essai";

export { ESSAI_REFUSE, modeEssai } from "@/lib/email/mode-essai";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  tag?: string;
  /** en-têtes supplémentaires (désinscription en un clic des lettres) */
  headers?: Record<string, string>;
  /** pièces jointes (facture PDF, export comptable…) */
  attachments?: { filename: string; content: Uint8Array | string }[];
}

const base64 = (c: Uint8Array | string) => Buffer.from(c).toString("base64");

/**
 * Vrai quand les e-mails partent vraiment (Resend branché, avec le domaine de la Maison). Faux : ils
 * sont seulement gardés dans Atelier › E-mails › Envoyés, et l'Atelier le dit au lieu d'annoncer un
 * envoi (demande du 14/12). Faux aussi en mode essai, où seuls les essais partent.
 */
export const envoiBranche = () => providerOf("email") === "resend" && Boolean(process.env.RESEND_API_KEY) && !modeEssai();

/** Ce que l'Atelier dit d'un e-mail gardé, pas encore parti. */
export const EMAIL_GARDE = "L’e-mail est gardé dans E-mails › Envoyés, mais il n’est pas parti\u00a0: l’envoi des e-mails n’est pas encore branché.";

export async function sendEmail(mail: OutgoingEmail): Promise<{ id: string; delivered: boolean }> {
  // en mode essai, seuls les essais partent : le reste est gardé, comme sans service d'envoi
  const essai = modeEssai();
  const key = providerOf("email") === "resend" && partVraiment(mail.tag) ? process.env.RESEND_API_KEY : undefined;
  const from = process.env.EMAIL_FROM ?? `${identity.name} <${identity.email}>`;
  // boîte d'envoi : le nom et la taille des pièces jointes, jamais leur contenu
  const { attachments, ...rest } = mail;
  const record = { ...rest, from, date: new Date().toISOString(), attachments: attachments?.map((a) => ({ filename: a.filename, size: Buffer.from(a.content).length })) };
  if (!key) {
    const id = `outbox-${Date.now()}`;
    await kv.push("email:outbox", { id, ...record, delivered: false }, 300);
    console.info(`[email] (simulation) → ${mail.to.replace(/^(.).*@/, "$1…@")} : ${mail.subject}`);
    return { id, delivered: false };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [mail.to],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      reply_to: mail.replyTo,
      headers: mail.headers,
      tags: mail.tag ? [{ name: "type", value: mail.tag }] : undefined,
      attachments: attachments?.map((a) => ({ filename: a.filename, content: base64(a.content) })),
    }),
  });
  const json = (await res.json().catch(() => ({}))) as { id?: string };
  // l'historique garde le message, jamais le code de connexion ni les jetons des liens (lib/email/masque.ts)
  const html = masquerSecrets(record.html, mail.tag);
  const text = masquerSecrets(record.text, mail.tag);
  await kv.push("email:outbox", { id: json.id ?? "", ...record, html, text, delivered: res.ok }, 300);
  if (!res.ok) throw new Error(essai && res.status === 403 ? ESSAI_REFUSE : `Resend : ${res.status}`);
  return { id: json.id ?? "", delivered: true };
}
