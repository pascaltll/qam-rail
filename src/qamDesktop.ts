// Apps › «Steam» (0.54): apps de escritorio del equipo (Flatpak, AppImage, sistema) que se abren desde el panel y se
// pueden agregar al cajón de apps de QAM. No se crea nada en Steam. Lo puro va aparte y se prueba.
import { callable } from "@decky/api";

import { crumb } from "./crumbs";
import { norm } from "./deskOrg";
import { desktopScan, type DesktopApp } from "./qamApps";

export { desktopScan };
export type { DesktopApp };

export interface DesktopPlan {
  ok: boolean; error?: string; name?: string; source?: string; icon_path?: string | null;
  argv?: string[]; exe?: string; args?: string; dir?: string; fullscreen?: boolean; browser?: "chromium" | "firefox" | null | string;
}
export interface Pin { key: string; name: string; source: string; icon: string | null }

export const desktopRun = callable<[key: string], { ok: boolean; already?: boolean; error?: string }>("desktop_run");
/** Espera a que una app recién abierta tenga su ventana lista. */
export const desktopShown = callable<[key: string, secs?: number], { ok: boolean }>("desktop_shown");
export interface DeskLook { ok: boolean; follow: boolean; qam_dark: boolean; zoom: number; tablet: boolean }
/** Aspecto con el que se abren las apps (`null` = no cambiar). */
export const desktopLook = callable<[follow?: boolean | null, qamDark?: boolean | null, zoom?: number | null, tablet?: boolean | null], DeskLook>("desktop_look");
export const desktopRunning = callable<[], { keys: string[]; apps?: Pin[] }>("desktop_running");
export const desktopFront = callable<[], { key: string | null }>("desktop_front");
/** Cierre ordenado. `state` «pregunta» (abrió un diálogo) o «sigue» (no se cerró): la app sigue viva y decide el usuario. */
export const desktopClose = callable<[key: string, force?: boolean], CloseResult>("desktop_close");
export interface CloseResult { ok: boolean; state?: string; error?: string | null }
/** Cambia la regla de una app (`null` = no tocar): si sale en la mesa, cómo se abre y si se aceptó su aviso. */
export const desktopRule = callable<[key: string, visible?: boolean | null, mode?: string | null, accept?: boolean | null], { ok: boolean; error?: string }>("desktop_rule");
export const desktopOverlay = callable<[on: boolean, reason?: string], { ok: boolean; skipped?: boolean; error?: string }>("desktop_overlay");
/** Caja negra: avisa de un evento de la interfaz (panel.abre, kb.cierra…). Nunca lleva lo que se escribe. */
export const qamEvent = callable<[ev: string, data?: Record<string, string | number | boolean | null>], void>("qam_event");
export const desktopRepair = callable<[], { ok: boolean; fixed?: string[]; error?: string }>("desktop_repair");
export const desktopMinimize = callable<[key: string], { ok: boolean; error?: string | null }>("desktop_minimize");
export const desktopHome = callable<[], { ok: boolean; n?: number }>("desktop_home");
export interface PadState { ok: boolean; on: boolean; active: boolean; devices: string[]; events: number; x: boolean }
export const desktopKey = callable<[text: string | null, key: string | null, mods?: string[] | null], { ok: boolean; wid?: string | null; error?: string | null }>("desktop_key");
export const desktopCursor = callable<[on?: boolean | null], { ok: boolean; on: boolean }>("desktop_cursor");
export const desktopAnim = callable<[on?: boolean | null], { ok: boolean; on: boolean }>("desktop_anim");
export type TouchState = { ok: boolean; on: boolean; full: boolean; text: boolean };
export const padTouch = callable<[on?: boolean | null, full?: boolean | null, text?: boolean | null], TouchState>("pad_touch");

/** Táctil de las apps de escritorio: «no» → «scroll» (dedo = rueda, dos dedos = zoom) → «completo» (toque, mantener y arrastrar propios). */
export const touchLabel = (t: { on: boolean; full: boolean }): string => (!t.on ? "no" : t.full ? "completo" : "scroll");
export const padEdges = callable<[on?: boolean | null, table?: Record<string, string> | null, look?: number[][] | null], { on: boolean; table: Record<string, string> }>("pad_edges");
export const padMouse = callable<[on?: boolean | null], PadState>("pad_mouse");
export const desktopKill = callable<[key: string], { ok: boolean; error?: string | null }>("desktop_kill");
export interface DeskOpts { ok: boolean; browser?: "chromium" | "firefox" | "other" | null; scale: number; touch: boolean; fullscreen: boolean; native?: boolean }
export const desktopOpts = callable<[key: string, scale?: number | null, touch?: boolean | null, fullscreen?: boolean | null, native?: boolean | null], DeskOpts>("desktop_opts");
export const SCALES = [1, 1.25, 1.5, 1.75, 2] as const;
export const scaleLabel = (s: number) => `${Math.round(s * 100)} %`;
export const desktopPins = callable<[], { pins: Pin[] }>("desktop_pins");
export const desktopPinSet = callable<[key: string, on: boolean], { ok: boolean; error?: string }>("desktop_pin_set");

const SOURCE_NAME: Record<string, string> = { flatpak: "Flatpak", appimage: "AppImage", system: "Sistema" };
export const sourceLabel = (s: string): string => SOURCE_NAME[s] ?? s;


/** Puro: filtra por nombre o grupo, sin acentos ni mayúsculas, y ordena por nombre. */
export function filterApps(apps: DesktopApp[], q: string): DesktopApp[] {
  const n = norm(q);
  const out = n ? apps.filter((a) => norm(a.name).includes(n) || norm(a.group || "").includes(n)) : apps.slice();
  return out.sort((a, b) => norm(a.name).localeCompare(norm(b.name)));
}

/** Puro: ¿está agregada al cajón de QAM? */
export const isPinned = (key: string, pins: Pin[]): boolean => pins.some((p) => p.key === key);

/** Puro: resumen de la fila («Flatpak · en QAM»). */
export function noteFor(a: Pick<DesktopApp, "source">, pinned: boolean): string {
  return pinned ? `${sourceLabel(a.source)} · en QAM` : sourceLabel(a.source);
}

// Cajón de QAM: las apps agregadas se cargan una vez por apertura (60 s) y se invalidan al cambiar.
let cache: { at: number; pins: Pin[] } | null = null;
export const pinsCached = (): Pin[] => cache?.pins ?? [];
export async function loadPins(force = false): Promise<Pin[]> {
  if (!force && cache && Date.now() - cache.at < 60_000) return cache.pins;
  const r = await desktopPins().catch(() => null);
  cache = { at: Date.now(), pins: Array.isArray(r?.pins) ? r!.pins : [] };
  return cache.pins;
}

/** Agrega o quita una app del cajón de QAM. */
export async function setPinned(a: Pick<DesktopApp, "key" | "name">, on: boolean): Promise<{ ok: boolean; error?: string }> {
  crumb(`${on ? "agregar a" : "quitar de"} QAM app de escritorio: ${a.name}`);
  const r = await desktopPinSet(a.key, on).catch((e) => ({ ok: false, error: String(e).slice(0, 80) }));
  await loadPins(true);
  return r;
}

/** Abre la app directamente (como el usuario, sin Steam). El backend avisa si se cierra enseguida con error. */
export async function openDesktopApp(key: string, name: string): Promise<{ ok: boolean; already?: boolean; error?: string }> {
  crumb(`abrir app de escritorio: ${name}`);
  try { return await desktopRun(key); } catch (err) { return { ok: false, error: String(err).slice(0, 80) }; }
}

/** Pide a la app que se cierre; no la mata. */
export async function closeDesktopApp(key: string, name: string): Promise<CloseResult> {
  crumb(`cerrar app de escritorio: ${name}`);
  try { return await desktopClose(key); } catch (err) { return { ok: false, error: String(err).slice(0, 80) }; }
}

/** Puro: ¿está abierta? */
export const isRunning = (key: string, running: string[]): boolean => running.includes(key);

/** Minimizar: Steam vuelve a verse; la app sigue abierta. */
export async function minimizeDesktopApp(key: string, name: string): Promise<{ ok: boolean; error?: string | null }> {
  crumb(`minimizar app de escritorio: ${name}`);
  try { return await desktopMinimize(key); } catch (err) { return { ok: false, error: String(err).slice(0, 80) }; }
}
/** Forzar el cierre (SIGKILL). */
export async function killDesktopApp(key: string, name: string): Promise<{ ok: boolean; error?: string | null }> {
  crumb(`forzar cierre de app de escritorio: ${name}`);
  try { return await desktopKill(key); } catch (err) { return { ok: false, error: String(err).slice(0, 80) }; }
}

// Apps abiertas por QAM Rail (compartido por el cajón y la pestaña Steam).
let runCache: { at: number; keys: string[]; apps: Pin[] } | null = null;
export const runningCached = (): string[] => runCache?.keys ?? [];
/** Apps de escritorio abiertas (con nombre e icono), estén o no agregadas a QAM. */
export const runningAppsCached = (): Pin[] => runCache?.apps ?? [];
let runFlight: Promise<string[]> | null = null;
/** Apps abiertas. `force` salta la caché de 4 s, pero las peticiones simultáneas (franja, fila de apps, pestaña) comparten una sola. */
export async function loadRunning(force = false): Promise<string[]> {
  if (!force && runCache && Date.now() - runCache.at < 4000) return runCache.keys;
  if (runFlight) return runFlight;
  runFlight = (async () => {
    const r = await desktopRunning().catch(() => null);
    runCache = { at: Date.now(), keys: Array.isArray(r?.keys) ? r!.keys : [], apps: Array.isArray(r?.apps) ? r!.apps : [] };
    return runCache.keys;
  })().finally(() => { runFlight = null; });
  return runFlight;
}

/** Puro: opciones del menú de una app de escritorio (abierta o no), en el orden en que se muestran. */
export function menuOptions(running: boolean): Array<{ id: "open" | "show" | "minimize" | "close" | "kill"; label: string }> {
  return running
    ? [{ id: "show", label: "Mostrar" }, { id: "minimize", label: "Minimizar" }, { id: "close", label: "Cerrar" }, { id: "kill", label: "Forzar cierre" }]
    : [{ id: "open", label: "Abrir" }];
}

/** Volver a Steam: todas las apps de escritorio quedan abiertas pero fuera de pantalla. */
export async function backToSteam(): Promise<{ ok: boolean }> {
  crumb("volver a Steam (apps abiertas fuera de pantalla)");
  try { return await desktopHome(); } catch { return { ok: false }; }
}
/** Puro: ¿hay que mostrar la franja de apps abiertas? Solo con apps de escritorio abiertas. */
export const showOpenStrip = (running: Array<{ key: string }>): boolean => running.length > 0;
