/**
 * Persistance clé-valeur minimale, utilisée pour :
 * newsletter, messages, commandes de démo et leurs étapes, numéros de création des certificats,
 * propositions et journal d'actions des agents.
 *
 * Pilotes :
 *  - Upstash Redis (REST) si KV_REST_API_URL / KV_REST_API_TOKEN (ou UPSTASH_REDIS_REST_*) sont définis
 *    (interrupteur STORE_PROVIDER, lib/config/providers.ts) ;
 *  - fichier JSON local sinon (.data/store.json, ou /tmp sur un environnement en lecture seule).
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { providerOf } from "@/lib/config/providers";

export interface KV {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  del(key: string): Promise<void>;
  /** Ajoute en tête de liste et tronque à `cap` éléments */
  push<T>(key: string, value: T, cap?: number): Promise<void>;
  list<T>(key: string, limit?: number): Promise<T[]>;
  /** Incrémente un compteur qui expire après `ttlSeconds` (fenêtres de limitation de débit) */
  incr(key: string, ttlSeconds: number): Promise<number>;
  /** Lit un compteur sans l'incrémenter (0 s'il n'existe pas ou a expiré) */
  peek(key: string): Promise<number>;
  /** Lit plusieurs compteurs d'un coup, dans l'ordre demandé (courbes de l'Atelier). */
  peekAll(keys: string[]): Promise<number[]>;
  /**
   * Numéro d'ordre permanent (numéro de création d'une pièce, par exemple) : incrémenté de façon
   * atomique, jamais remis à zéro ni expiré, jamais deux fois le même même en cas d'appels simultanés.
   */
  next(key: string): Promise<number>;
  /**
   * Verrou atomique : pose `key` avec le jeton `jeton` seulement si elle n'existe pas, pour `ttlMs`
   * millisecondes (SET NX PX). Renvoie true si le verrou est pris.
   */
  prendre(key: string, jeton: string, ttlMs: number): Promise<boolean>;
  /** Rend un verrou seulement s'il porte encore ce jeton : jamais celui d'un autre détenteur. */
  rendre(key: string, jeton: string): Promise<void>;
}

const restUrl = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const restToken = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

class UpstashKV implements KV {
  // champs écrits en clair (sans « private » dans le constructeur) pour que les tests unitaires
  // puissent charger ce module avec Node seul (tests/unit/mode-essai.test.ts)
  private url: string;
  private token: string;
  constructor(url: string, token: string) {
    this.url = url;
    this.token = token;
  }
  private async cmd<T = unknown>(...args: (string | number)[]): Promise<T> {
    const res = await fetch(this.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`KV ${args[0]} : ${res.status}`);
    const json = (await res.json()) as { result: T };
    return json.result;
  }
  async get<T>(key: string) {
    const raw = await this.cmd<string | null>("GET", key);
    return raw == null ? null : (JSON.parse(raw) as T);
  }
  async set<T>(key: string, value: T) {
    await this.cmd("SET", key, JSON.stringify(value));
  }
  async del(key: string) {
    await this.cmd("DEL", key);
  }
  async push<T>(key: string, value: T, cap = 1000) {
    await this.cmd("LPUSH", key, JSON.stringify(value));
    await this.cmd("LTRIM", key, 0, cap - 1);
  }
  async list<T>(key: string, limit = 100) {
    const raw = await this.cmd<string[]>("LRANGE", key, 0, limit - 1);
    return (raw ?? []).map((r) => JSON.parse(r) as T);
  }
  async incr(key: string, ttlSeconds: number) {
    // INCR et EXPIRE d'un seul geste : un compteur (verrou, marque) ne reste jamais sans expiration
    return Number(await this.cmd<number>("EVAL", "local n = redis.call('INCR', KEYS[1]) if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end return n", 1, key, ttlSeconds));
  }
  async peek(key: string) {
    return Number((await this.cmd<string | null>("GET", key)) ?? 0);
  }
  async peekAll(keys: string[]) {
    // une commande pour mille compteurs, au lieu d'une par compteur
    const lots = Array.from({ length: Math.ceil(keys.length / 1000) }, (_, i) => keys.slice(i * 1000, (i + 1) * 1000));
    const lus = await Promise.all(lots.map((lot) => this.cmd<(string | null)[]>("MGET", ...lot)));
    return lus.flat().map((n) => Number(n ?? 0));
  }
  async next(key: string) {
    // INCR est atomique côté Redis, et la clé ne reçoit aucune expiration
    return Number(await this.cmd<number>("INCR", key));
  }
  async prendre(key: string, jeton: string, ttlMs: number) {
    // une seule commande : la clé ne peut jamais rester posée sans expiration
    return (await this.cmd<string | null>("SET", key, jeton, "NX", "PX", ttlMs)) === "OK";
  }
  async rendre(key: string, jeton: string) {
    await this.cmd("EVAL", "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end", 1, key, jeton);
  }
}

type FileData = Record<string, unknown>;

class FileKV implements KV {
  private cache: FileData | null = null;
  private loading: Promise<FileData> | null = null;
  private writing: Promise<void> = Promise.resolve();
  private file: string;
  constructor(file: string) {
    this.file = file;
  }

  /** Un seul chargement du fichier, partagé par les appels simultanés (aucune écriture perdue). */
  private load(): Promise<FileData> {
    if (this.cache) return Promise.resolve(this.cache);
    this.loading ??= fs
      .readFile(this.file, "utf8")
      .then((raw) => JSON.parse(raw) as FileData)
      .catch(() => ({}) as FileData)
      .then((data) => (this.cache ??= data));
    return this.loading;
  }
  private async save() {
    const data = JSON.stringify(this.cache ?? {}, null, 1);
    this.writing = this.writing.then(async () => {
      try {
        await fs.mkdir(path.dirname(this.file), { recursive: true });
        // écriture atomique : un lecteur ne voit jamais un fichier à moitié écrit
        const tmp = `${this.file}.${process.pid}.tmp`;
        await fs.writeFile(tmp, data);
        await fs.rename(tmp, this.file);
      } catch {
        /* système de fichiers en lecture seule : on reste en mémoire */
      }
    });
    await this.writing;
  }
  async get<T>(key: string) {
    const d = await this.load();
    return (d[key] as T) ?? null;
  }
  async set<T>(key: string, value: T) {
    const d = await this.load();
    d[key] = value;
    await this.save();
  }
  async del(key: string) {
    if (this.counters.delete(key)) return;
    const d = await this.load();
    delete d[key];
    await this.save();
  }
  async push<T>(key: string, value: T, cap = 1000) {
    const d = await this.load();
    const arr = ((d[key] as T[]) ?? []).slice(0, cap - 1);
    d[key] = [value, ...arr];
    await this.save();
  }
  async list<T>(key: string, limit = 100) {
    const d = await this.load();
    return ((d[key] as T[]) ?? []).slice(0, limit);
  }
  // compteurs en mémoire seulement : inutile de réécrire le fichier à chaque requête
  private counters = new Map<string, { n: number; exp: number }>();
  async incr(key: string, ttlSeconds: number) {
    const now = Date.now();
    const c = this.counters.get(key);
    const next = c && c.exp > now ? { n: c.n + 1, exp: c.exp } : { n: 1, exp: now + ttlSeconds * 1000 };
    this.counters.set(key, next);
    if (this.counters.size > 5000) for (const [k, v] of this.counters) if (v.exp <= now) this.counters.delete(k);
    return next.n;
  }
  async peek(key: string) {
    const c = this.counters.get(key);
    // un numéro d'ordre permanent (next) vit dans le fichier
    return c && c.exp > Date.now() ? c.n : Number((await this.load())[key]) || 0;
  }
  async peekAll(keys: string[]) {
    return Promise.all(keys.map((k) => this.peek(k)));
  }
  // verrous en mémoire : un seul processus lit et écrit le fichier
  private verrous = new Map<string, { jeton: string; exp: number }>();
  async prendre(key: string, jeton: string, ttlMs: number) {
    const v = this.verrous.get(key);
    if (v && v.exp > Date.now()) return false;
    this.verrous.set(key, { jeton, exp: Date.now() + ttlMs });
    return true;
  }
  async rendre(key: string, jeton: string) {
    if (this.verrous.get(key)?.jeton === jeton) this.verrous.delete(key);
  }
  async next(key: string) {
    const d = await this.load();
    // lecture et écriture sans attente entre les deux : atomique dans ce processus
    const n = (Number(d[key]) || 0) + 1;
    d[key] = n;
    await this.save();
    return n;
  }
}

function fileLocation() {
  if (process.env.AWREA_STORE_FILE) return process.env.AWREA_STORE_FILE;
  // fichier distinct (tests de bout en bout menés à côté du serveur de développement, par exemple)
  if (process.env.STORE_FILE) return path.resolve(process.env.STORE_FILE);
  if (process.env.VERCEL) return "/tmp/awrea-store.json";
  return path.join(process.cwd(), ".data", "store.json");
}

const g = globalThis as unknown as { __awreaKV?: KV };

export const storeMode: "upstash" | "file" = providerOf("store") === "upstash" ? "upstash" : "file";

export const kv: KV = g.__awreaKV ?? (g.__awreaKV = storeMode === "upstash" ? new UpstashKV(restUrl!, restToken!) : new FileKV(fileLocation()));
