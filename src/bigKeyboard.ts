// Teclado grande sobre la app: una ruta propia, transparente y vacía salvo el teclado. Steam pone su pantalla de inicio (la fila de juegos)
// sobre cualquier app que no lance él; llevando Steam a esta ruta, la app se ve por encima del teclado. [H] hasta probarlo en el equipo.
import { Navigation } from "@decky/ui";

import { desktopOverlay } from "./qamDesktop";

export const BIG_KEYBOARD_ROUTE = "/qam-rail/teclado";

let shown = false;
let lastToggle = 0;

/** ¿Está abierto el teclado grande? (lo sabemos porque solo se abre y se cierra desde aquí) */
export function isBigKeyboardOpen(): boolean { return shown; }

/** Steam + Y desde el mando: abre el teclado grande, o lo cierra si ya está. Ignora repeticiones de menos de 700 ms. */
export function toggleBigKeyboard(now: number = Date.now()): boolean {
  if (now - lastToggle < 700) return false;
  lastToggle = now;
  if (shown) { closeBigKeyboard(); return true; }
  return openBigKeyboard();
}

/** Abre la ruta del teclado (con el overlay de Steam arriba, que es lo que deja ver la interfaz sobre la app). */
export function openBigKeyboard(): boolean {
  try {
    void Promise.resolve(desktopOverlay(true, "teclado")).catch(() => undefined);
    Navigation.Navigate(BIG_KEYBOARD_ROUTE);
    shown = true;
    return true;
  } catch {
    return false;
  }
}

/** La página del teclado registra aquí su cierre animado (null al desmontarse). Con ella montada, cerrar = salida animada y luego `closeBigKeyboardNow`. */
let exitHook: (() => boolean) | null = null;
export function setKbExit(f: (() => boolean) | null): void { exitHook = f; }

/** Cierra el teclado: con la página montada, con su animación de salida; si no, de inmediato. */
export function closeBigKeyboard(): void {
  if (exitHook) {
    try { exitHook(); return; } catch { /* sin animación: se cierra ya */ }
  }
  closeBigKeyboardNow();
}

/** Cierra de verdad (sin animación): vuelve a Steam a donde estaba y baja el overlay. Solo una vez por apertura. */
export function closeBigKeyboardNow(): void {
  const was = shown;
  shown = false;
  if (!was) return;
  try { Navigation.NavigateBack(); } catch { /* nada */ }
  void Promise.resolve(desktopOverlay(false, "teclado")).catch(() => undefined);
}

/** La ruta desapareció por su cuenta (Steam navegó a otra página): se anota como cerrado y se baja el overlay, sin volver atrás. */
export function kbRouteGone(): void {
  if (!shown) return;
  shown = false;
  void Promise.resolve(desktopOverlay(false, "teclado")).catch(() => undefined);
}

/** Prueba por CDP: con `window.__qamRailKbDry = true` el teclado no escribe en la app (solo refleja lo pulsado en su vista previa). */
export function kbDry(): boolean {
  try { return !!(window as unknown as { __qamRailKbDry?: boolean }).__qamRailKbDry; } catch { return false; }
}

/** Gancho para scripts por CDP (scripts/bp_teclado.py): abrir, cerrar y saber si está abierto sin el combo del mando. Devuelve cómo quitarlo. */
export function installKbHook(): () => void {
  const w = window as unknown as { __qamRailKb?: unknown };
  w.__qamRailKb = { open: () => openBigKeyboard(), close: () => closeBigKeyboard(), isOpen: () => isBigKeyboardOpen() };
  return () => { delete w.__qamRailKb; };
}
