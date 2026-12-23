// Cambiador de apps sobre la app (dev.131): una ruta propia y transparente con tarjetas de las apps abiertas; mismo patrón que el teclado grande
// (bigKeyboard.ts): la ruta se crea primero, el overlay de Steam lo sube la página cuando ya es transparente y al cerrar baja el overlay y luego vuelve atrás.
import { Navigation } from "@decky/ui";

import { desktopOverlay } from "./qamDesktop";

export const SWITCHER_ROUTE = "/qam-rail/cambiador";
const REASON = "cambiador";
const OVERLAY_FALLBACK_MS = 2000;

/** Un encargo en lugar de la mesa: tapar mientras se abre una app, o preguntar si se cierra la de delante. */
export type SwitcherJob = { kind: "abrir"; key: string; name: string; icon: string | null; warn: string | null; run?: Promise<{ ok: boolean; already?: boolean; error?: string }> } | { kind: "cerrar" };
let job: SwitcherJob | null = null;
export const switcherJob = (): SwitcherJob | null => job;

let shown = false;
let overlayUp = false;
let lastToggle = 0;

export function isSwitcherOpen(): boolean { return shown; }

/** Gesto de borde (o combo): abre el cambiador, o lo cierra si ya está. Ignora repeticiones de menos de 700 ms. */
export function toggleSwitcher(now: number = Date.now()): boolean {
  if (now - lastToggle < 700) return false;
  lastToggle = now;
  if (shown) { closeSwitcher(); return true; }
  return openSwitcher();
}

/** La página ya está montada y la transición de Steam terminó: sube el overlay (una vez por apertura). */
export function switcherPageReady(): Promise<unknown> {
  if (!shown || overlayUp) return Promise.resolve();
  overlayUp = true;
  return Promise.resolve(desktopOverlay(true, REASON)).catch(() => undefined);
}

export function openSwitcher(what: SwitcherJob | null = null): boolean {
  if (shown) return what === null;
  try {
    job = what;
    overlayUp = false;
    Navigation.Navigate(SWITCHER_ROUTE);
    shown = true;
    setTimeout(() => { if (shown && !overlayUp) switcherPageReady(); }, OVERLAY_FALLBACK_MS);
    return true;
  } catch {
    return false;
  }
}

let exitHook: (() => boolean) | null = null;
export function setSwitcherExit(f: (() => boolean) | null): void { exitHook = f; }

/** Cierra con la animación de salida de la página si está montada; si no, de inmediato. */
export function closeSwitcher(): void {
  if (exitHook) {
    try { exitHook(); return; } catch { /* sin animación */ }
  }
  closeSwitcherNow();
}

/** Cierra de verdad: baja el overlay y DESPUÉS vuelve atrás (a los 400 ms se vuelve igualmente). Una sola vez por apertura. */
export function closeSwitcherNow(): void {
  const was = shown;
  shown = false;
  overlayUp = false;
  if (!was) return;
  let back = false;
  const goBack = (): void => { if (back) return; back = true; try { Navigation.NavigateBack(); } catch { /* nada */ } };
  void Promise.resolve(desktopOverlay(false, REASON)).then(goBack, goBack);
  setTimeout(goBack, 400);
}

/** La ruta desapareció por su cuenta: se anota como cerrado y se baja el overlay, sin volver atrás. */
export function switcherRouteGone(): void {
  if (!shown) return;
  shown = false;
  overlayUp = false;
  void Promise.resolve(desktopOverlay(false, REASON)).catch(() => undefined);
}

/** Gancho para scripts por CDP (abrir, cerrar y saber si está abierto sin el gesto de borde). Devuelve cómo quitarlo. */
export function installSwitcherHook(): () => void {
  const w = window as unknown as { __qamRailSw?: unknown };
  w.__qamRailSw = { open: () => openSwitcher(), close: () => closeSwitcher(), isOpen: () => isSwitcherOpen() };
  return () => { delete w.__qamRailSw; };
}
