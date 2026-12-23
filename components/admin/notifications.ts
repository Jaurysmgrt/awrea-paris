"use client";
/**
 * Notifications de l'Atelier, côté appareil : ce que ce téléphone ou cet ordinateur sait faire, et son
 * abonnement. Partagé par la page « Application » et par l'invitation de la Vue d'ensemble.
 */
import { useSyncExternalStore } from "react";
import type { Plateforme } from "@/lib/admin/autoriser";

export type Environnement = { plateforme: Plateforme; installee: boolean; push: boolean; permission: NotificationPermission | "absente" };

function lireEnvironnement(): string {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const plateforme: Plateforme = ios ? "ios" : /Android/.test(ua) ? "android" : "ordinateur";
  const installee = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const push = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;
  const permission = "Notification" in window ? Notification.permission : "absente";
  return JSON.stringify({ plateforme, installee, push, permission });
}
const SERVEUR = JSON.stringify({ plateforme: "serveur", installee: false, push: false, permission: "absente" });
const jamais = () => () => {};
export const useEnvironnement = () => JSON.parse(useSyncExternalStore(jamais, lireEnvironnement, () => SERVEUR)) as Environnement;

function versOctets(base64: string): Uint8Array<ArrayBuffer> {
  const b = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const brut = atob(b);
  const sortie = new Uint8Array(new ArrayBuffer(brut.length));
  for (let i = 0; i < brut.length; i++) sortie[i] = brut.charCodeAt(i);
  return sortie;
}

export async function appelAtelier(url: string, methode: string, corps: unknown) {
  const r = await fetch(url, { method: methode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
  const d = (await r.json().catch(() => ({}))) as { error?: string; message?: string };
  if (!r.ok) throw new Error(d.error ?? "La demande n’a pas abouti. Réessayez.");
  return d;
}

/** L'abonnement de cet appareil, ou null. */
export async function abonnementIci(base: string): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
  const reg = await navigator.serviceWorker.getRegistration(`${base}/`).catch(() => undefined);
  return (await reg?.pushManager.getSubscription().catch(() => null)) ?? null;
}

/**
 * Attend que le service worker soit en service. Pas `navigator.serviceWorker.ready` : la Vue d'ensemble
 * (« /adresse », sans barre finale) est hors de sa portée (« /adresse/ »), et l'attente n'y finissait jamais.
 */
function enService(reg: ServiceWorkerRegistration): Promise<void> {
  const sw = reg.active ?? reg.waiting ?? reg.installing;
  if (!sw || sw.state === "activated") return Promise.resolve();
  return new Promise((ok) => {
    const suivre = () => {
      if (sw.state !== "activated" && sw.state !== "redundant") return;
      sw.removeEventListener("statechange", suivre);
      ok();
    };
    sw.addEventListener("statechange", suivre);
  });
}

/** L'appareil a dit non : l'écran montre alors les gestes pour autoriser (lib/admin/autoriser.ts). */
export class RefusAppareil extends Error {}

/** Demande l'autorisation, abonne cet appareil et l'enregistre dans l'Atelier ; rend son adresse technique. */
export async function abonnerIci(atelier: { base: string; api: (path: string) => string }, clePublique: string | null): Promise<string> {
  if (!clePublique) throw new Error("Les notifications ne sont pas encore branchées.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new RefusAppareil("Cet appareil bloque les notifications de l’Atelier.");
  let sub: PushSubscription;
  try {
    const reg = (await navigator.serviceWorker.getRegistration(`${atelier.base}/`)) ?? (await navigator.serviceWorker.register(`${atelier.base}/sw.js`, { scope: `${atelier.base}/`, updateViaCache: "none" }));
    await enService(reg);
    sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: versOctets(clePublique) }));
  } catch {
    // le message du navigateur est en anglais, et ne dit pas quoi faire
    throw new Error("Cet appareil n’a pas pu s’inscrire aux notifications. Vérifiez sa connexion à internet, puis réessayez.");
  }
  await appelAtelier(atelier.api("/application/appareils"), "POST", { abonnement: sub.toJSON() });
  return sub.endpoint;
}
