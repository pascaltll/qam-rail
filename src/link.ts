// Enlace con apps de QAM (py_modules/qam_link.py): crea (si falta) el atajo no-Steam de un juego y lo lanza.
import { addEventListener, callable, removeEventListener } from "@decky/api";

import { readApps } from "./apps";

export interface LinkArt { b64: string; type: "png" | "jpg"; path: string }
export interface LinkGame {
  key: string; name: string; exe: string; start_dir: string; launch_options: string;
  appid: number | null; run_delay_ms: number; art: Record<string, LinkArt>;
}
export interface LinkResult { ok: boolean; appid?: number; created?: boolean; launched?: boolean; error?: string; detail?: string }

interface SteamApps {
  AddShortcut?: (name: string, exe: string, dir: string, opts: string) => Promise<number>;
  SetShortcutName?: (appid: number, name: string) => void;
  SetShortcutIcon?: (appid: number, path: string) => void;
  SetCustomArtworkForApp?: (appid: number, b64: string, type: string, asset: number) => Promise<void>;
  RunGame?: (gameid: string, options: string, a: number, b: number) => void;
}

const reply = callable<[id: string, result: LinkResult], boolean>("link_reply");
const ASSET: Record<string, number> = { portrait: 0, hero: 1, logo: 2, banner: 3 };

/** Puro (probado): el gameid de 64 bits de un acceso no-Steam, que es lo que pide RunGame. */
export const shortcutGameId = (appid: number): string => ((BigInt(appid >>> 0) << 32n) | 0x02000000n).toString();

/** Puro (probado): el atajo que ya sirve para este juego (por appid o por nombre). */
export function existingShortcut(game: Pick<LinkGame, "appid" | "name">, list: Array<{ appid: number; name: string; isShortcut: boolean }>): number | null {
  const own = list.filter((a) => a.isShortcut);
  if (game.appid && own.some((a) => a.appid === game.appid)) return game.appid;
  const n = game.name.trim().toLowerCase();
  return own.find((a) => a.name.trim().toLowerCase() === n)?.appid ?? null;
}

export async function runShortcut(game: LinkGame, host: unknown = window, later: (fn: () => void, ms: number) => void = (fn, ms) => { window.setTimeout(fn, ms); }): Promise<LinkResult> {
  const s = (host as { SteamClient?: { Apps?: SteamApps } }).SteamClient?.Apps;
  if (!s?.AddShortcut || !s.RunGame) return { ok: false, error: "steam", detail: "Steam no permite crear atajos desde aquí" };
  let appid = existingShortcut(game, readApps(host as never));
  const created = appid === null;
  if (appid === null) {
    try { appid = await s.AddShortcut(game.name, game.exe, game.start_dir, game.launch_options); } catch (e) { return { ok: false, error: "crear", detail: String(e) }; }
    if (!appid) return { ok: false, error: "crear", detail: "Steam no devolvió el atajo" };
    try { s.SetShortcutName?.(appid, game.name); } catch { /* nombre por defecto */ }
    for (const [kind, img] of Object.entries(game.art)) {
      try {
        if (kind === "icon") s.SetShortcutIcon?.(appid, img.path);
        else if (ASSET[kind] !== undefined) await s.SetCustomArtworkForApp?.(appid, img.b64, img.type, ASSET[kind]);
      } catch { /* sin esa imagen */ }
    }
  }
  const id = appid;
  // Recién creado, Steam necesita un momento para registrarlo; además la app puede pedir que se espere a que ella cierre.
  later(() => { try { s.RunGame?.(shortcutGameId(id), "", -1, 100); } catch { /* Steam lo anota */ } }, Math.max(game.run_delay_ms, created ? 800 : 0));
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
