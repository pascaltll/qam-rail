import { Router } from "@decky/ui";

// Sustituye de verdad el QAM: en vez de dejar que Steam abra su ventana y esconderla despues, se envuelven las
// funciones de MenuStore que abren el menu rapido. [H] Los nombres (OpenQuickAccessMenu / OpenSideMenu(2) /
// ToggleSideMenu(2)) vienen de los tipos de @decky/ui; cual usa el boton fisico no esta comprobado, por eso se envuelven las tres.
const SIDE_MENU_QAM = 2;

// Los originales se guardan fuera del objeto de Steam (puede estar sellado/congelado y no admitir propiedades nuevas).
const originals = new WeakMap<object, { open?: unknown; side?: unknown; toggle?: unknown }>();

interface MenuStoreLike {
  OpenQuickAccessMenu?: (...a: unknown[]) => unknown;
  OpenSideMenu?: (menu: number, ...a: unknown[]) => unknown;
  ToggleSideMenu?: (menu: number, ...a: unknown[]) => unknown;
}

function findStores(): MenuStoreLike[] {
  const found = new Set<MenuStoreLike>();
  const add = (w: unknown) => {
    const ms = (w as { MenuStore?: MenuStoreLike } | null | undefined)?.MenuStore;
    if (ms && typeof ms === "object") found.add(ms);
  };
  try {
    const su = (window as unknown as { SteamUIStore?: { GetFocusedWindowInstance?: () => unknown } }).SteamUIStore;
    add(su?.GetFocusedWindowInstance?.());
    const ws = (Router as unknown as { WindowStore?: { GamepadUIMainWindowInstance?: unknown; SteamUIWindows?: unknown[] } }).WindowStore;
    add(ws?.GamepadUIMainWindowInstance);
    (ws?.SteamUIWindows ?? []).forEach(add);
  } catch { /* sin stores: queda la via por visibilidad */ }
  return [...found];
}

export interface MenuPatch {
  dispose(): void;
  info(): { stores: number; patched: string[]; errors: string[] };
}

// Cada envoltura recuerda la función que tapa: así una carga nueva puede quitar las que quedaron de otra anterior.
const MARK = "__qamRailOrig";

/** La función de Steam que hay debajo de nuestras envolturas, por muchas que se hayan apilado. */
function unwrap(ms: MenuStoreLike, key: keyof MenuStoreLike): unknown {
  let fn = ms[key] as (Record<string, unknown> & (() => unknown)) | undefined;
  while (typeof fn?.[MARK] === "function") fn = fn[MARK] as typeof fn;
  // Hasta dev.231 no llevaban marca y se apilaban sin quitarse: se reconocen por su código y se vuelve a la de la clase.
  if (fn && String(fn).includes("SIDE_MENU_QAM")) return (Object.getPrototypeOf(ms) as Record<string, unknown>)?.[key] ?? fn;
  return fn;
}

/** Asigna una funcion en el objeto; si la asignacion directa no esta permitida prueba defineProperty. */
function setFn(ms: MenuStoreLike, key: keyof MenuStoreLike, fn: unknown): void {
  try {
    (ms as unknown as Record<string, unknown>)[key] = fn;
    if ((ms as unknown as Record<string, unknown>)[key] === fn) return;
  } catch { /* se prueba defineProperty */ }
  Object.defineProperty(ms, key, { value: fn, writable: true, configurable: true });
}

/**
 * `handle` se llama en lugar de abrir el QAM de Steam; `pass()` devuelve true cuando el QAM de Steam debe abrirse de verdad
 * (peticion explicita del usuario o piloto roto).
 */
export function patchMenus(handle: () => void, pass: () => boolean, log: (m: string) => void, onPress: () => boolean = () => false): MenuPatch {
  // dev.178: `onPress` ve CADA pulsación del QAM (pase o no al de Steam); si devuelve true, la pulsación ya se atendió (doble QAM).
  const seen = (): boolean => { try { return onPress(); } catch { return false; } };
  const patched: string[] = [];
  const errors: string[] = [];
  const stores = findStores();
  for (const ms of stores) {
    if (originals.has(ms)) continue;
    const orig: { open?: unknown; side?: unknown; toggle?: unknown } = { open: unwrap(ms, "OpenQuickAccessMenu"), side: unwrap(ms, "OpenSideMenu"), toggle: unwrap(ms, "ToggleSideMenu") };
    originals.set(ms, orig);
    const attempt = (name: string, fn: () => void) => {
      try { fn(); patched.push(name); } catch (e) { errors.push(`${name}: ${String(e)}`); }
    };
    if (typeof orig.open === "function") {
      attempt("OpenQuickAccessMenu", () => setFn(ms, "OpenQuickAccessMenu", Object.assign(function (this: unknown, ...a: unknown[]) {
        if (seen()) return undefined;
        if (pass()) return (orig.open as (...x: unknown[]) => unknown).apply(this, a);
        handle();
        return undefined;
      }, { [MARK]: orig.open })));
    }
    if (typeof orig.side === "function") {
      attempt("OpenSideMenu", () => setFn(ms, "OpenSideMenu", Object.assign(function (this: unknown, menu: number, ...a: unknown[]) {
        if (menu === SIDE_MENU_QAM && seen()) return undefined;
        if (menu === SIDE_MENU_QAM && !pass()) { handle(); return undefined; }
        return (orig.side as (...x: unknown[]) => unknown).apply(this, [menu, ...a]);
      }, { [MARK]: orig.side })));
    }
    if (typeof orig.toggle === "function") {
      attempt("ToggleSideMenu", () => setFn(ms, "ToggleSideMenu", Object.assign(function (this: unknown, menu: number, ...a: unknown[]) {
        if (menu === SIDE_MENU_QAM && seen()) return undefined;
        if (menu === SIDE_MENU_QAM && !pass()) { handle(); return undefined; }
        return (orig.toggle as (...x: unknown[]) => unknown).apply(this, [menu, ...a]);
      }, { [MARK]: orig.toggle })));
    }
  }
  log(`MenuStore: ${stores.length} store(s), envueltas: ${patched.join(",") || "ninguna"}${errors.length ? ` | errores: ${errors.join("; ")}` : ""}`);
  return {
    dispose() {
      for (const ms of stores) {
        const o = originals.get(ms);
        if (!o) continue;
        // Cada una por separado: OpenQuickAccessMenu puede estar bloqueada y su error dejaba las otras dos puestas.
        for (const [key, fn] of [["OpenQuickAccessMenu", o.open], ["OpenSideMenu", o.side], ["ToggleSideMenu", o.toggle]] as const) {
          if (!fn || (ms as unknown as Record<string, unknown>)[key] === fn) continue;
          try { setFn(ms, key, fn); } catch { /* bloqueada: no se llegó a envolver */ }
        }
        originals.delete(ms);
      }
    },
    info: () => ({ stores: stores.length, patched, errors }),
  };
}
