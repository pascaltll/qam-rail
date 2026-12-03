// Enlace con apps de QAM (py_modules/qam_link.py): crea (si falta) el atajo no-Steam de un juego y lo lanza.
import { addEventListener, callable, removeEventListener } from "@decky/api";

import { readApps, toEntry } from "./apps";
import { collectionName, collectionQueue } from "./collection";
import { createShortcut, runGame, setShortcutArt, steamApps } from "./steam";

export interface LinkArt { b64: string; type: "png" | "jpg"; path: string }
export interface LinkGame {
  key: string; name: string; exe: string; start_dir: string; launch_options: string;
  appid: number | null; run_delay_ms: number; art: Record<string, LinkArt>; run?: boolean;
  /** dev.178: colección de Steam donde se guarda el atajo («Forgeinator»); vacío = ninguna. */
  collection?: string | null;
}
export interface LinkResult { ok: boolean; appid?: number; created?: boolean; launched?: boolean; error?: string; detail?: string }

const reply = callable<[id: string, result: LinkResult], boolean>("link_reply");
const linkLog = callable<[msg: string], void>("link_log");

type Queue = { add(name: string, appid: number): void };
let sharedQueue: Queue | null = null;
const defaultQueue = (): Queue => (sharedQueue ??= collectionQueue(undefined, undefined, undefined, undefined, (m) => { void linkLog(m).catch(() => undefined); }));

/** Puro (probado): el gameid de 64 bits de un acceso no-Steam, que es lo que pide RunGame. */
export const shortcutGameId = (appid: number): string => ((BigInt(appid >>> 0) << 32n) | 0x02000000n).toString();

/** Puro (probado): el atajo que ya sirve para este juego (por appid o por nombre). */
export function existingShortcut(game: Pick<LinkGame, "appid" | "name">, list: Array<{ appid: number; name: string; isShortcut: boolean }>): number | null {
  const own = list.filter((a) => a.isShortcut);
  if (game.appid && own.some((a) => a.appid === game.appid)) return game.appid;
  const n = game.name.trim().toLowerCase();
  return own.find((a) => a.name.trim().toLowerCase() === n)?.appid ?? null;
}

/**
 * Todos los atajos no-Steam. dev.177: `readApps` mira primero la colección «juegos locales», que en la Ally no trae NINGÚN atajo
 * (0 de 71): no se encontraba el que ya existía y cada «Añadir a Steam» creaba un duplicado. Los atajos están en `appStore.allApps`.
 */
export function shortcutList(host: unknown): Array<{ appid: number; name: string; isShortcut: boolean }> {
  const h = host as { appStore?: { allApps?: unknown } };
  const fromStore = Array.isArray(h.appStore?.allApps)
    ? (h.appStore!.allApps as unknown[]).map((x) => (x && typeof x === "object" ? toEntry(x as never) : null)).filter((x): x is NonNullable<typeof x> => !!x && x.isShortcut)
    : [];
  return [...fromStore, ...readApps(host as never).filter((x) => x.isShortcut)];
}

export async function runShortcut(game: LinkGame, host: unknown = window, later: (fn: () => void, ms: number) => void = (fn, ms) => { window.setTimeout(fn, ms); }, queue: Queue | null = null): Promise<LinkResult> {
  const s = steamApps(host);
  if (!s?.AddShortcut || !s.RunGame) return { ok: false, error: "steam", detail: "Steam no permite crear atajos desde aquí" };
  let appid = existingShortcut(game, shortcutList(host));
  const created = appid === null;
  if (appid === null) {
    try { appid = await createShortcut(s, { name: game.name, exe: game.exe, dir: game.start_dir, options: game.launch_options }); } catch (e) { return { ok: false, error: "crear", detail: String(e) }; }
    if (!appid) return { ok: false, error: "crear", detail: "Steam no devolvió el atajo" };
  }
  const id = appid;
  const coll = collectionName(game.collection);
  if (coll) { try { (queue ?? defaultQueue()).add(coll, id); } catch { /* sin colección: el atajo sirve igual */ } }
  // El arte se pone al crear, al «añadir» y en el atajo que la app reconoce como suyo (así llegan las carátulas nuevas).
  if (created || game.run === false || game.appid === id) await setShortcutArt(s, id, game.art);
  if (game.run === false) return { ok: true, appid: id, created, launched: false };
  // Recién creado, Steam necesita un momento para registrarlo; además la app puede pedir que se espere a que ella cierre.
  later(() => { try { runGame(shortcutGameId(id), host); } catch { /* Steam lo anota */ } }, Math.max(game.run_delay_ms, created ? 800 : 0));
  return { ok: true, appid: id, created, launched: true };
}

/** Atiende las peticiones del backend. Devuelve cómo dejar de hacerlo. */
export function startLink(): () => void {
  const on = (rid: string, game: LinkGame): void => {
    void runShortcut(game).catch((e): LinkResult => ({ ok: false, error: "interfaz", detail: String(e) })).then((r) => reply(rid, r));
  };
  addEventListener("qam_link", on);
  return () => { try { removeEventListener("qam_link", on); } catch { /* ya no estaba */ } };
}
