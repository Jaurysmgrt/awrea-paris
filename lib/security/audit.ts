/**
 * Journal de sécurité : connexions à l'Atelier (réussies, refusées, bloquées), connexions
 * inhabituelles, requêtes refusées (origine étrangère, débit dépassé). Il alimente le tableau de
 * bord (Réglages → Sécurité) et le contrôle quotidien de l'agent de maintenance.
 *
 * Chaque connexion réussie envoie un e-mail à la titulaire du compte (copie à SECURITY_ALERT_EMAIL),
 * avec un lien « ce n'était pas moi » qui ferme toutes les sessions. Une connexion depuis un
 * appareil (navigateur et système) ou un réseau (adresse IP tronquée) jamais vu depuis 90 jours est
 * signalée comme inhabituelle. Un compte bloqué après plusieurs échecs prévient aussi sa titulaire.
 * Les adresses IP sont conservées tronquées (RGPD : minimisation).
 */
import "server-only";
import { createHash } from "node:crypto";
import { kv } from "@/lib/store";
import { identity } from "@/content/brand/identity";
import { brandEmail } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email/send";
import { signaler } from "@/lib/admin/push";
import { sign } from "@/lib/auth/session";
import { sessionGeneration } from "@/lib/auth/admin";
import { adressesActives } from "@/lib/auth/accounts";
import { atelierHref } from "@/lib/admin/path";
import { absolute } from "@/lib/seo/metadata";

export type SecurityEventType =
  | "admin_password_ok"
  | "admin_password_fail"
  | "admin_code_fail"
  | "admin_login_ok"
  | "admin_login_blocked"
  | "admin_login_unusual"
  | "admin_enrolled"
  | "admin_password_set"
  | "admin_account_locked"
  | "admin_revoked"
  | "admin_passkey_added"
  | "admin_passkey_removed"
  | "admin_passkey_fail"
  | "admin_person_added"
  | "admin_person_removed"
  | "admin_person_invited"
  | "admin_account_reset"
  | "admin_invitation_used";

export interface SecurityEvent {
  at: string;
  type: SecurityEventType;
  /** réseau tronqué (IPv4 /24, IPv6 /48) */
  network: string;
  device: string;
  detail?: string;
}

const EVENTS_KEY = "security:events";
const KNOWN_KEY = "security:admin-known";
const KNOWN_DAYS = 90;

/** IP tronquée : assez pour reconnaître un réseau, pas pour identifier une personne. */
export function network(ip: string): string {
  if (ip.includes(":")) return `${ip.split(":").slice(0, 3).join(":")}::/48`;
  const parts = ip.split(".");
  return parts.length === 4 ? `${parts.slice(0, 3).join(".")}.0/24` : "inconnu";
}

/** Famille d'appareil lisible (navigateur + système), sans numéro de version. */
export function device(userAgent: string | null): string {
  const ua = userAgent ?? "";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navigateur inconnu";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "système inconnu";
  return `${browser} · ${os}`;
}

export async function logSecurityEvent(type: SecurityEventType, req: Request, ip: string, detail?: string): Promise<SecurityEvent> {
  const event: SecurityEvent = { at: new Date().toISOString(), type, network: network(ip), device: device(req.headers.get("user-agent")), detail };
  await kv.push(EVENTS_KEY, event, 2000).catch(() => {});
  return event;
}

export async function securityEvents(limit = 200): Promise<SecurityEvent[]> {
  return kv.list<SecurityEvent>(EVENTS_KEY, limit);
}

type Known = Record<string, string>; // empreinte → dernière connexion réussie

const fingerprint = (kind: "device" | "network", value: string) => `${kind}:${createHash("sha256").update(value).digest("hex").slice(0, 16)}`;

/**
 * À appeler après une connexion réussie (double authentification validée) : enregistre l'appareil
 * et le réseau, et écrit à la titulaire du compte, en signalant une connexion inhabituelle.
 */
export async function recordAdminLogin(req: Request, ip: string, email: string): Promise<{ unusual: boolean }> {
  const ev = await logSecurityEvent("admin_login_ok", req, ip, email);
  const known = (await kv.get<Known>(KNOWN_KEY)) ?? {};
  const now = Date.now();
  for (const [k, at] of Object.entries(known)) if (now - Date.parse(at) > KNOWN_DAYS * 86_400_000) delete known[k];
  const d = fingerprint("device", `${email}|${ev.device}`);
  const n = fingerprint("network", `${email}|${ev.network}`);
  const firstEver = !Object.keys(known).some((k) => k.startsWith("device:"));
  const unusual = !firstEver && (!known[d] || !known[n]);
  if (unusual) await logSecurityEvent("admin_login_unusual", req, ip, `${email} : ${!known[d] ? "appareil inconnu" : "réseau inconnu"}`);
  known[d] = ev.at;
  known[n] = ev.at;
  await kv.set(KNOWN_KEY, known);
  await loginEmail(email, ev, unusual, req).catch((e) => console.error("[sécurité] alerte de connexion non envoyée", e));
  // application de l'Atelier : l'appareil, jamais l'adresse e-mail ni le réseau
  await signaler({ type: "securite", titre: unusual ? "Connexion inhabituelle" : "Connexion à l’Atelier", texte: `${unusual ? "Appareil ou réseau inconnu" : "Nouvelle session"} : ${ev.device}. Ce n’était pas vous ? Fermez toutes les sessions dans les Réglages.`, chemin: "/reglages", etiquette: "connexion" });
  return { unusual };
}

/** Lien « ce n'était pas moi » : ferme toutes les sessions et remet le compte à zéro (7 jours). */
export async function revokeLink(email: string): Promise<string> {
  const t = sign({ purpose: "revoquer", email, g: await sessionGeneration() }, 7 * 24 * 3600);
  return absolute(`${atelierHref("/revoquer")}?t=${encodeURIComponent(t)}`);
}

const recipients = (email: string) => [...new Set([email, process.env.SECURITY_ALERT_EMAIL].filter(Boolean) as string[])];
const when = (at: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(at));

function place(req: Request): string {
  const city = req.headers.get("x-vercel-ip-city");
  const country = req.headers.get("x-vercel-ip-country");
  if (!city && !country) return "";
  return `, vers ${[city ? decodeURIComponent(city) : "", country ?? ""].filter(Boolean).join(", ")}`;
}

async function loginEmail(email: string, ev: SecurityEvent, unusual: boolean, req: Request) {
  const link = await revokeLink(email);
  const { html, text } = brandEmail({
    preheader: unusual ? "Une connexion à l’Atelier vient d’avoir lieu depuis un appareil ou un réseau que nous ne connaissions pas." : "Une connexion à l’Atelier vient d’avoir lieu avec votre compte.",
    title: unusual ? "Connexion inhabituelle à l’Atelier" : "Connexion à l’Atelier",
    paragraphs: [
      `Votre compte ${email} vient d’entrer dans l’Atelier le ${when(ev.at)}, depuis ${ev.device} (réseau ${ev.network}${place(req)}).`,
      unusual ? "Cet appareil ou ce réseau n’avait jamais servi à entrer depuis trois mois." : "Si c’est bien vous, il n’y a rien à faire.",
      "Si ce n’est pas vous, ouvrez le lien ci-dessous. Toutes les sessions seront fermées et votre compte devra être recréé avec le mot de passe d’installation. Changez ensuite ce mot de passe dans Vercel (ATELIER_PASSWORD).",
    ],
    cta: { label: "Ce n’était pas moi", href: link },
    signature: "La sécurité du site Awrea Paris",
  });
  await sendEmail({ to: recipients(email).join(","), subject: unusual ? "Connexion inhabituelle à l’Atelier" : "Connexion à l’Atelier", html, text, tag: "securite" });
}

/** Face ID ou l'empreinte ajouté sur un appareil : la titulaire est prévenue, avec le lien « Ce n'était pas moi ». */
export async function alertPasskeyAdded(email: string, req: Request, ip: string) {
  const ev = await logSecurityEvent("admin_passkey_added", req, ip, email);
  await signaler({ type: "securite", titre: "Face ID ou empreinte ajouté", texte: `Un appareil (${ev.device}) ouvre maintenant l’Atelier par Face ID ou empreinte.`, chemin: "/reglages", etiquette: "cle-acces" });
  const link = await revokeLink(email);
  const { html, text } = brandEmail({
    preheader: "Face ID ou l’empreinte d’un appareil ouvre maintenant l’Atelier avec votre compte.",
    title: "Face ID ou empreinte ajouté à l’Atelier",
    paragraphs: [
      `Le ${when(ev.at)}, Face ID ou l’empreinte de l’appareil ${ev.device} (réseau ${ev.network}${place(req)}) a été ajouté à votre compte ${email}. Cet appareil ouvre maintenant l’Atelier d’un geste.`,
      "Si c’est bien vous, il n’y a rien à faire.",
      "Si ce n’est pas vous, ouvrez le lien ci-dessous : toutes les sessions seront fermées et votre compte remis à zéro, clés comprises.",
    ],
    cta: { label: "Ce n’était pas moi", href: link },
    signature: "La sécurité du site Awrea Paris",
  });
  await sendEmail({ to: recipients(email).join(","), subject: "Face ID ou empreinte ajouté à l’Atelier", html, text, tag: "securite" }).catch((e) => console.error("[sécurité] alerte d’ajout de clé non envoyée", e));
}

/**
 * Un accès ajouté, retiré, un nouveau code d'invitation ou un compte remis à zéro : tous les
 * administrateurs sont prévenus (application, e-mail). Seule la personne qui a fait le geste reçoit
 * le lien « Ce n'était pas moi » (le sien) ; les autres reçoivent un avis sans lien, et la personne
 * concernée est prévenue quand son accès change sans qu'elle l'ait demandé. Le code d'invitation
 * n'est jamais envoyé.
 */
export async function alertPersonne(action: "ajout" | "retrait" | "invitation" | "remise", personne: string, par: string, req: Request, ip: string) {
  const type = { ajout: "admin_person_added", retrait: "admin_person_removed", invitation: "admin_person_invited", remise: "admin_account_reset" } as const;
  const ev = await logSecurityEvent(type[action], req, ip, `${personne} (par ${par})`);
  const titre = { ajout: "Accès ajouté à l’Atelier", retrait: "Accès retiré de l’Atelier", invitation: "Nouveau code d’invitation", remise: "Compte de l’Atelier remis à zéro" }[action];
  const fait = {
    ajout: `${par} a ajouté un accès pour ${personne}. Cette personne entrera une première fois avec son code d’invitation, puis choisira son mot de passe et son code.`,
    retrait: `${par} a retiré l’accès de ${personne}. Ses sessions, son mot de passe, sa double authentification, son Face ID et les notifications de ses appareils sont supprimés.`,
    invitation: `${par} a donné un nouveau code d’invitation à ${personne}. Son ancien mot de passe, sa double authentification, son Face ID et ses notifications ne servent plus.`,
    remise: `${par} a remis à zéro le compte ${personne}. Son mot de passe, sa double authentification, son Face ID et ses notifications ne servent plus ; il faudra entrer de nouveau avec le mot de passe d’installation.`,
  }[action];
  const quand = `Le ${when(ev.at)}, depuis ${ev.device} (réseau ${ev.network}${place(req)}) : ${fait}`;
  await signaler({ type: "securite", titre, texte: action === "ajout" ? "Une personne peut maintenant entrer dans l’Atelier." : "Un accès à l’Atelier a changé.", chemin: "/reglages", etiquette: "personnes" });

  const envoyer = (to: string[], paragraphs: string[], cta?: { label: string; href: string }) => {
    if (!to.length) return Promise.resolve();
    const { html, text } = brandEmail({ preheader: titre, title: titre, paragraphs, cta, signature: "La sécurité du site Awrea Paris" });
    return sendEmail({ to: to.join(","), subject: titre, html, text, tag: "securite" }).catch((e) => console.error("[sécurité] alerte sur les accès non envoyée", e));
  };
  // qui a fait le geste : son propre lien « Ce n'était pas moi »
  await envoyer([par], [quand, "Si c’est bien vous, il n’y a rien à faire.", `Sinon, ouvrez le lien ci-dessous : toutes les sessions seront fermées et votre compte remis à zéro.`], { label: "Ce n’était pas moi", href: await revokeLink(par) });
  // les autres administrateurs (et l'adresse de sécurité) : un avis, sans lien
  const admins = await adressesActives().catch(() => [] as string[]);
  const autres = [...new Set([...admins, process.env.SECURITY_ALERT_EMAIL].filter((x): x is string => Boolean(x)))].filter((x) => x !== par && x !== personne);
  await envoyer(autres, [quand, "Si vous êtes au courant, il n’y a rien à faire.", `Sinon, ouvrez l’Atelier, Réglages › Sécurité : fermez toutes les sessions et retirez ou remettez à zéro l’accès en cause.`]);
  // la personne concernée, quand son accès change sans qu'elle l'ait fait
  if (action === "invitation" || action === "remise") {
    await envoyer([personne], [quand, `Si vous n’êtes pas au courant, prévenez sans attendre l’autre personne qui gère l’Atelier.`]);
  }
}

/** Première entrée d'une personne invitée : tous les administrateurs sont prévenus. */
export async function alertInvitationUtilisee(personne: string, req: Request, ip: string) {
  const ev = await logSecurityEvent("admin_invitation_used", req, ip, personne);
  await signaler({ type: "securite", titre: "Invitation utilisée", texte: "Une personne invitée vient d’entrer pour la première fois.", chemin: "/reglages", etiquette: "personnes" });
  const admins = (await adressesActives().catch(() => [] as string[])).filter((x) => x !== personne);
  if (!admins.length) return;
  const titre = "Invitation à l’Atelier utilisée";
  const { html, text } = brandEmail({
    preheader: titre,
    title: titre,
    paragraphs: [`Le ${when(ev.at)}, depuis ${ev.device} (réseau ${ev.network}${place(req)}) : ${personne} a utilisé son code d’invitation et choisit son mot de passe.`, `Si ce n’est pas cette personne, ouvrez l’Atelier, Réglages › Sécurité : retirez cet accès.`],
    signature: "La sécurité du site Awrea Paris",
  });
  await sendEmail({ to: admins.join(","), subject: titre, html, text, tag: "securite" }).catch((e) => console.error("[sécurité] alerte d’invitation non envoyée", e));
}

/** Compte bloqué après plusieurs échecs : la titulaire est prévenue. */
export async function alertLocked(email: string, req: Request, ip: string) {
  const ev = await logSecurityEvent("admin_account_locked", req, ip, email);
  await signaler({ type: "securite", titre: "Compte bloqué", texte: `Plusieurs tentatives de connexion ont échoué depuis ${ev.device} : l’Atelier est bloqué une demi-heure.`, chemin: "/reglages", etiquette: "blocage" });
  const { html, text } = brandEmail({
    preheader: "Plusieurs tentatives de connexion ont échoué sur votre compte de l’Atelier.",
    title: "Compte de l’Atelier bloqué pour une demi-heure",
    paragraphs: [
      `Plusieurs tentatives de connexion à votre compte ${email} ont échoué le ${when(ev.at)}, depuis ${ev.device} (réseau ${ev.network}${place(req)}).`,
      "Le compte reste bloqué une demi-heure. Si ce n’est pas vous, gardez votre mot de passe secret et prévenez la personne qui gère le site : le réseau pourra être bloqué dans le pare-feu.",
    ],
    signature: "La sécurité du site Awrea Paris",
  });
  await sendEmail({ to: recipients(email).join(","), subject: "Compte de l’Atelier bloqué", html, text, tag: "securite" }).catch((e) => console.error("[sécurité] alerte de blocage non envoyée", e));
}

/** Requêtes refusées (compteurs du jour et de la veille, voir countRefusal). */
async function dailyCount(kind: "csrf" | "rate", hours: number): Promise<number> {
  const days = Math.max(1, Math.ceil(hours / 24));
  let total = 0;
  for (let i = 0; i <= days; i++) total += await kv.peek(`security:count:${kind}:${new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10)}`).catch(() => 0);
  return total;
}

/** Résumé des dernières 24 heures, pour le contrôle quotidien de l'agent de maintenance. */
export async function securityDigest(hours = 24) {
  const since = Date.now() - hours * 3_600_000;
  const recent = (await securityEvents(2000)).filter((e) => Date.parse(e.at) >= since);
  const count = (t: SecurityEventType) => recent.filter((e) => e.type === t).length;
  return {
    since: new Date(since).toISOString(),
    adminLogins: count("admin_login_ok"),
    adminFailures: count("admin_password_fail") + count("admin_code_fail"),
    adminBlocked: count("admin_login_blocked"),
    unusualLogins: count("admin_login_unusual"),
    lockedAccounts: count("admin_account_locked"),
    csrfBlocked: await dailyCount("csrf", hours),
    rateLimited: await dailyCount("rate", hours),
    /** réseaux à l'origine de plus de 20 échecs : à bloquer dans le pare-feu Vercel */
    suspiciousNetworks: Object.entries(
      recent.filter((e) => ["admin_password_fail", "admin_code_fail", "admin_login_blocked"].includes(e.type)).reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.network]: (acc[e.network] ?? 0) + 1 }), {}),
    )
      .filter(([, n]) => n > 20)
      .map(([network, failures]) => ({ network, failures })),
  };
}
