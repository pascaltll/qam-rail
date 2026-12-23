// Modo tableta de la capa de apps: ajuste, gestos que pone y lógica de la «mesa» (pestañas y tirar una app hacia arriba). Puro salvo el ajuste.
import type { DeskSections } from "./deskOrg";
import type { EdgeTable } from "./edgeGestures";
import type { DesktopApp } from "./qamDesktop";

const LS = "qr.tablet";
const LS_PREV = "qr.tabletPrev";
export interface TouchPrev { on: boolean; full: boolean; text: boolean; edges: boolean; table: EdgeTable }

export const tabletOn = (): boolean => { try { return window.localStorage.getItem(LS) === "1"; } catch { return false; } };
/** Enciende o apaga. Al encender guarda cómo estaba el táctil (`prev`) para devolverlo al apagar; devuelve lo guardado. */
export function setTablet(on: boolean, prev?: TouchPrev): TouchPrev | null {
  try {
    const old = window.localStorage.getItem(LS_PREV);
    if (on) { if (prev && !tabletOn()) window.localStorage.setItem(LS_PREV, JSON.stringify(prev)); }
    else window.localStorage.removeItem(LS_PREV);
    window.localStorage.setItem(LS, on ? "1" : "0");
    return old ? (JSON.parse(old) as TouchPrev) : null;
  } catch { return null; }
}
/** Arriba, el panel; abajo, la mesa; izquierda, atrás; derecha, la app anterior. */
export const TABLET_TABLE: EdgeTable = { top: "qam", bottom: "recents", left: "back", right: "switcher" };

export interface DeskTab { id: string; label: string; count: number }
/** Pestañas de la barra lateral: Todo, Favoritas, AppImage y un grupo por pestaña. Las vacías no salen. */
export function deskTabs(apps: DesktopApp[], s: DeskSections): DeskTab[] {
  const t: DeskTab[] = [
    { id: "todo", label: "Todo", count: apps.length },
    { id: "favoritas", label: "Favoritas", count: s.favs.length },
    { id: "appimage", label: "AppImage", count: apps.filter((a) => a.source === "appimage").length },
    ...s.groups.map((g) => ({ id: `g:${g.group}`, label: g.group, count: g.apps.length })),
  ];
  return t.filter((x) => x.id === "todo" || x.count > 0);
}
/** Pestaña «Elegir apps»: primero lo que está fuera, junto a su motivo; luego lo que se ve. */
export const CHOOSE = "elegir";
export function chooseBlocks(apps: DesktopApp[]): Array<{ title: string; apps: DesktopApp[] }> {
  const by = new Map<string, DesktopApp[]>();
  for (const a of apps) if (a.hidden) by.set(a.why ?? "Otras", [...(by.get(a.why ?? "Otras") ?? []), a]);
  return [...[...by.entries()].map(([why, list]) => ({ title: `Fuera de la mesa: ${why.charAt(0).toLowerCase()}${why.slice(1)}`, apps: list })), { title: "En la mesa", apps: apps.filter((a) => !a.hidden) }].filter((b) => b.apps.length > 0);
}
/** Lo que se ve en una pestaña, por bloques con título. */
export function deskBlocks(tab: string, apps: DesktopApp[], s: DeskSections): Array<{ title: string; apps: DesktopApp[] }> {
  if (tab === "favoritas") return [{ title: "Favoritas", apps: s.favs }];
  if (tab === "appimage") return [{ title: "AppImage", apps: apps.filter((a) => a.source === "appimage") }];
  const g = s.groups.filter((x) => tab === "todo" || tab === `g:${x.group}`).map((x) => ({ title: x.group, apps: x.apps }));
  return (tab === "todo" ? [{ title: "Favoritas", apps: s.favs }, { title: "Recientes", apps: s.recent }, ...g] : g).filter((b) => b.apps.length > 0);
}

/** Las primeras `n` apps de los bloques: lo que cabe en la pantalla, para pintarlo antes que el resto. */
export function firstApps(blocks: Array<{ title: string; apps: DesktopApp[] }>, n: number): Array<{ title: string; apps: DesktopApp[] }> {
  const out: Array<{ title: string; apps: DesktopApp[] }> = [];
  for (const b of blocks) { if (n <= 0) break; out.push({ title: b.title, apps: b.apps.slice(0, n) }); n -= b.apps.length; }
  return out;
}

// Tirar de una app abierta hacia arriba la cierra. Hasta 12 px no se decide nada; si va de lado, es la tira la que se desplaza.
export const LIFT_SLOP = 12;
export const LIFT_CLOSE = 54;
export type Lift = "nada" | "tira" | "sube";
export const liftKind = (dx: number, dy: number): Lift => (Math.hypot(dx, dy) < LIFT_SLOP ? "nada" : dy < 0 && -dy > Math.abs(dx) * 1.2 ? "sube" : "tira");
/** Al soltar: ¿se cierra? Por recorrido, o por un golpe corto y rápido (px/ms). */
export const liftCloses = (dy: number, ms: number): boolean => -dy >= LIFT_CLOSE || (-dy >= 26 && -dy / Math.max(1, ms) > 0.6);
