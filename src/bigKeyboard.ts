// Teclado grande sobre la app: una ruta propia, transparente y vacía salvo el teclado. Steam pone su pantalla de inicio (la fila de juegos)
// sobre cualquier app que no lance él; llevando Steam a esta ruta, la app se ve por encima del teclado. [H] hasta probarlo en el equipo.
import { Navigation } from "@decky/ui";

import { kbPlacement } from "./kbModel";
import { desktopOverlay } from "./qamDesktop";

export const BIG_KEYBOARD_ROUTE = "/qam-rail/teclado";

let shown = false;
let place = kbPlacement();
/** Dónde va el teclado de esta apertura (arriba o abajo, normal o compacto). */
export function bigKeyboardPlacement(): { top: boolean; compact: boolean } { return place; }
let lastToggle = 0;

/** ¿Está abierto el teclado grande? (lo sabemos porque solo se abre y se cierra desde aquí) */
export function isBigKeyboardOpen(): boolean { return shown; }

/** Steam + Y desde el mando: abre el teclado grande, o lo cierra si ya está. Ignora repeticiones de menos de 700 ms. */
export function toggleBigKeyboard(now: number = Date.now(), tapY?: number): boolean {
  if (now - lastToggle < 700) return false;
  lastToggle = now;
  if (shown) { closeBigKeyboard(); return true; }
  return openBigKeyboard(tapY);
}

/** ¿Ya subió el overlay de Steam para esta apertura? (lo sube la página al montarse; si no llega, un respaldo a los 600 ms). */
let overlayUp = false;
const OVERLAY_FALLBACK_MS = 2000;   // la página espera a que acabe la transición de Steam (hasta ~1,3 s) antes de pedir el overlay

/** La página del teclado ya está montada, escudada y con la transición de Steam terminada: ahora sí se sube el overlay de Steam. Antes se subía ANTES de crear la ruta
 *  y, mientras tanto, Steam enseñaba su propia pantalla tapando a la app («Firefox desaparece y vuelve con el teclado», medido el 25-nov). */
export function kbPageReady(): Promise<unknown> {
  if (!shown || overlayUp) return Promise.resolve();
  overlayUp = true;
  return Promise.resolve(desktopOverlay(true, "teclado")).catch(() => undefined);
}

/** Abre la ruta del teclado. El overlay de Steam, que es lo que deja ver la interfaz sobre la app, lo sube la página cuando ya es transparente. */
export function openBigKeyboard(tapY?: number): boolean {
  if (shown) return true;
  try {
    place = kbPlacement(tapY);
    overlayUp = false;
    Navigation.Navigate(BIG_KEYBOARD_ROUTE);
    shown = true;
    setTimeout(() => { if (shown && !overlayUp) kbPageReady(); }, OVERLAY_FALLBACK_MS);   // por si la página no llega a montarse a tiempo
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
    // false = su cierre animado ya se usó y la página sigue ahí: se cierra sin animación en vez de no hacer nada
    try { if (exitHook()) return; } catch { /* sin animación: se cierra ya */ }
  }
  closeBigKeyboardNow();
}

/** Cierra de verdad (sin animación): primero baja el overlay (la app vuelve a verse) y DESPUÉS vuelve atrás en Steam, para que la pantalla de Steam
 *  que aparece al volver no se vea un instante sobre la app. Si el backend tarda, a los 400 ms se vuelve atrás igualmente. Solo una vez por apertura. */
export function closeBigKeyboardNow(): void {
  const was = shown;
  shown = false;
  overlayUp = false;
  if (!was) return;
  let back = false;
  const goBack = (): void => { if (back) return; back = true; try { Navigation.NavigateBack(); } catch { /* nada */ } };
  void Promise.resolve(desktopOverlay(false, "teclado")).then(goBack, goBack);
  setTimeout(goBack, 400);
  // Salida de emergencia: si la página sigue montada, «atrás» no la quitó (en la Ally el historial de Steam volvía a ella) y taparía todo.
  setTimeout(() => { if (!shown && exitHook) { try { Navigation.Navigate("/library/home"); } catch { /* nada */ } } }, STUCK_MS);
}
const STUCK_MS = 1500;

let afterGone: (() => void) | null = null;
const GONE_FALLBACK_MS = 2000;
const GONE_SETTLE_MS = 150;

/** Se abrió el QAM con el teclado grande puesto. La pantalla del teclado oculta todo lo que Steam pinta alrededor, también el panel, y al cerrarla
 *  después Steam volvía a su página anterior tapando la app (Ally, 29-nov). Como en Android: primero se va el teclado y después se abre el panel.
 *  Devuelve true si había teclado (el que llama no debe seguir). */
export function yieldToPanel(menus: { close(): void; open(): void }): boolean {
  if (!shown) return false;
  let done = false;
  const reopen = (): void => {
    if (done) return;
    done = true;
    afterGone = null;
    setTimeout(() => { try { menus.open(); } catch { /* el usuario puede volver a pulsar */ } }, GONE_SETTLE_MS);
  };
  try { menus.close(); } catch { /* nada */ }
  afterGone = reopen;
  closeBigKeyboard();
  setTimeout(reopen, GONE_FALLBACK_MS);
  return true;
}

/** La ruta desapareció por su cuenta (Steam navegó a otra página): se anota como cerrado y se baja el overlay, sin volver atrás. */
export function kbRouteGone(): void {
  const gone = afterGone;
  afterGone = null;
  gone?.();
  if (!shown) return;
  shown = false;
  overlayUp = false;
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
