// Modelo del teclado grande (puro, sin interfaz): qué teclas tiene cada página, qué hace cada una y cómo cambia el estado al pulsarla.
// La interfaz (QamKeyboard.tsx) solo dibuja lo que sale de `buildPage` y llama a `press`; así todo el comportamiento se prueba sin pantalla.
// Rejilla: todas las filas suman GRID_COLS columnas y cada tecla mide un múltiplo de 0,25 columna, de modo que sus bordes caen en las mismas
// líneas en todas las filas (la fila de abajo queda alineada con las de arriba y ↑/↓ de la cruceta suben y bajan recto).
import { ROWS, SYMBOL_ROWS, keyChar } from "./keyboardLayout";

export const GRID_COLS = 10;
/** Pistas de la rejilla CSS por columna lógica (permite teclas de 1,25 o 1,5 columnas con los bordes alineados). */
export const TRACKS_PER_COL = 4;

export type Page = "letters" | "symbols" | "more";
export type KeyKind = "char" | "act" | "mod" | "main";

/** Lo que hace una tecla al pulsarla. */
export type KbAct =
  | { k: "text"; text: string; ctrl?: boolean }            // un carácter (con ctrl: atajo, p. ej. Ctrl+C)
  | { k: "key"; key: string }                              // tecla con nombre (BackSpace, Return, Left…)
  | { k: "shift" } | { k: "caps" } | { k: "ctrl" } | { k: "alt" }
  | { k: "page"; to: Page };

export interface KbKey {
  id: string;
  label: string;
  w: number;            // ancho en columnas lógicas
  kind: KeyKind;
  act: KbAct;
  repeat?: boolean;     // al mantenerla pulsada se repite (⌫, flechas)
  on?: boolean;         // tecla de estado encendida (Mayús, Bloq, Ctrl, AltGr)
  dot?: boolean;        // marca de Bloq Mayús activado
  first?: boolean;      // tecla que recibe el foco al abrir la página
}

export interface KbState { shift: boolean; caps: boolean; alt: boolean; ctrl: boolean; page: Page }
export const INITIAL: KbState = { shift: false, caps: false, alt: false, ctrl: false, page: "letters" };

/** Lo que hay que mandar a la app tras una pulsación (la interfaz lo envía al backend y decide si lo refleja en la vista previa). */
export interface KbSend { text?: string; key?: string; ctrl?: boolean }

const ch = (text: string, label = text): KbKey => ({ id: `c:${text}`, label, w: 1, kind: "char", act: { k: "text", text } });
const act = (id: string, label: string, w: number, a: KbAct, kind: KeyKind = "act", extra: Partial<KbKey> = {}): KbKey => ({ id, label, w, kind, act: a, ...extra });
const key = (id: string, label: string, w: number, name: string, repeat = false): KbKey => act(id, label, w, { k: "key", key: name }, "act", { repeat });
const sc = (id: string, label: string, text: string, w: number): KbKey => act(id, label, w, { k: "text", text, ctrl: true });

/** ¿Capa de mayúsculas activa? (Mayús de una vez o Bloq.) */
export const layerOn = (st: KbState): boolean => st.shift || st.caps;

/** Filas de una página con el estado actual (etiquetas con Mayús/AltGr, teclas de estado encendidas). */
export function buildPage(page: Page, st: KbState): KbKey[][] {
  const layer = layerOn(st);
  const letter = (k: [string, string?, string?], first = false): KbKey => {
    const c = keyChar(k, layer, st.alt);
    return { ...ch(c), id: `c:${k[0]}`, first };
  };
  if (page === "letters") {
    return [
      ROWS[0].map((k) => letter(k as [string, string?, string?])),
      ROWS[1].map((k) => letter(k as [string, string?, string?])),
      ROWS[2].map((k) => letter(k as [string, string?, string?], k[0] === "g")),
      [act("shift", st.caps ? "⇪" : "⇧", 1.5, { k: "shift" }, "mod", { on: layer, dot: st.caps }), ...ROWS[3].map((k) => letter(k as [string, string?, string?])),
        key("bksp", "⌫", 1.5, "BackSpace", true)],
      [act("sym", "123", 1.5, { k: "page", to: "symbols" }), act("more", "Más", 1, { k: "page", to: "more" }), { ...ch(","), id: "comma" },
        act("space", "Espacio", 4, { k: "text", text: " " }), { ...ch("."), id: "dot" }, key("enter", "Intro", 1.5, "Return")].map((k) => (k.id === "enter" ? { ...k, kind: "main" as const } : k)),
    ];
  }
  if (page === "symbols") {
    return [
      ...SYMBOL_ROWS.map((r, i) => r.map((c) => ({ ...ch(c), first: i === 0 && c === "1" }))),
      [act("abc", "ABC", 2, { k: "page", to: "letters" }, "mod"), key("left", "←", 1, "Left", true), act("space", "Espacio", 3, { k: "text", text: " " }),
        key("right", "→", 1, "Right", true), key("bksp", "⌫", 1, "BackSpace", true), { ...key("enter", "Intro", 2, "Return"), kind: "main" as const }],
    ];
  }
  return [
    [key("esc", "Esc", 1.25, "Escape"), key("tab", "Tab", 1.25, "Tab"), act("ctrl", "Ctrl", 1.25, { k: "ctrl" }, "mod", { on: st.ctrl }),
      act("alt", "AltGr", 1.25, { k: "alt" }, "mod", { on: st.alt }), key("left", "←", 1, "Left", true), key("up", "↑", 1, "Up", true),
      key("down", "↓", 1, "Down", true), key("right", "→", 1, "Right", true), key("del", "Supr", 1, "Delete", true)],
    [sc("all", "Todo", "a", 1.25), { ...sc("copy", "Copiar", "c", 1.25), first: true }, sc("paste", "Pegar", "v", 1.25), sc("cut", "Cortar", "x", 1.25),
      sc("undo", "Deshacer", "z", 1.25), sc("url", "Dirección", "l", 1.25), sc("newtab", "Pestaña +", "t", 1.25), sc("closetab", "Cerrar pest.", "w", 1.25)],
    [key("home", "Inicio", 2, "Home"), key("end", "Fin", 2, "End"), key("pgup", "Re Pág", 2, "Prior", true), key("pgdn", "Av Pág", 2, "Next", true), key("f11", "Pantalla completa", 2, "F11")],
    [sc("zoomout", "Zoom −", "-", 3), sc("zoomin", "Zoom +", "=", 3), sc("zoom0", "Zoom 100 %", "0", 4)],
    [act("abc", "ABC", 2, { k: "page", to: "letters" }, "mod"), act("space", "Espacio", 4, { k: "text", text: " " }),
      key("bksp", "⌫", 2, "BackSpace", true), { ...key("enter", "Intro", 2, "Return"), kind: "main" as const }],
  ];
}

/** Ancho total de una fila en columnas. */
export const rowWidth = (r: KbKey[]): number => r.reduce((n, k) => n + k.w, 0);

/** Pistas de la rejilla CSS que ocupa una tecla (entero: los anchos son múltiplos de 0,25 columna). */
export const spanOf = (k: KbKey): number => Math.round(k.w * TRACKS_PER_COL);

/** Mayús como en el móvil: un toque = una letra; otro toque = Bloq Mayús; otro lo apaga. */
export function tapShift(st: KbState): KbState {
  if (st.caps) return { ...st, caps: false, shift: false };
  if (st.shift) return { ...st, shift: false, caps: true };
  return { ...st, shift: true };
}

/** Pulsar una tecla: devuelve el estado siguiente y lo que hay que mandar a la app (null si solo cambió el estado).
 *  Mayús, AltGr y Ctrl de una vez se apagan al mandar algo; Bloq se queda. Al cambiar de página se conserva el estado. */
export function press(st: KbState, k: KbKey): { state: KbState; send: KbSend | null } {
  const a = k.act;
  switch (a.k) {
    case "shift": return { state: tapShift(st), send: null };
    case "caps": return { state: { ...st, caps: !st.caps, shift: false }, send: null };
    case "ctrl": return { state: { ...st, ctrl: !st.ctrl }, send: null };
    case "alt": return { state: { ...st, alt: !st.alt }, send: null };
    case "page": return { state: { ...st, page: a.to }, send: null };
    case "text": return { state: { ...st, shift: false, alt: false, ctrl: false }, send: { text: a.text, ...(a.ctrl || st.ctrl ? { ctrl: true } : {}) } };
    case "key": return { state: { ...st, shift: false, alt: false, ctrl: false }, send: { key: a.key, ...(st.ctrl ? { ctrl: true } : {}) } };
  }
}

/** Botones del mando (códigos de GamepadButton de @decky/ui) que actúan sobre el estado del teclado; null = no es de teclado. */
export type PadCmd = { t: "shift" } | { t: "symbols" } | { t: "caps" } | { t: "send"; key: string };
export function padCmd(button: number | undefined): PadCmd | null {
  switch (button) {
    case 7: return { t: "shift" };                 // LT = Mayús
    case 8: return { t: "symbols" };               // RT = símbolos/letras
    case 15: return { t: "caps" };                 // L3 = Bloq Mayús
    case 5: return { t: "send", key: "Left" };     // LB = cursor ←
    case 6: return { t: "send", key: "Right" };    // RB = cursor →
    default: return null;
  }
}

/** Aplica un botón del mando al estado; devuelve también lo que hay que mandar (cursor). RT alterna entre símbolos y letras. */
export function padPress(st: KbState, c: PadCmd): { state: KbState; send: KbSend | null } {
  if (c.t === "shift") return { state: { ...st, shift: !st.shift }, send: null };
  if (c.t === "caps") return { state: { ...st, caps: !st.caps, shift: false }, send: null };
  if (c.t === "symbols") return { state: { ...st, page: st.page === "symbols" ? "letters" : "symbols" }, send: null };
  return { state: st, send: { key: c.key } };
}

/** Cierre con animación de salida: `request` la inicia una sola vez y `done` se llama exactamente una vez (al acabar el tiempo o con `force`).
 *  Si el cierre se pide dos veces (B y Steam+Y seguidos) o la animación no llega a terminar, no se cierra dos veces ni se queda abierto. */
export function createCloser(done: () => void, ms: number, onStart?: () => void, timers: { set: (f: () => void, ms: number) => unknown; clear: (t: unknown) => void } = {
  // Funciones flecha: en el navegador de Steam `setTimeout` lanza «Illegal invocation» si se llama como método de otro objeto (`timers.set(...)`), cosa que Node no hace.
  set: (f, t) => setTimeout(f, t), clear: (t) => clearTimeout(t as ReturnType<typeof setTimeout>),
}) {
  let state: "open" | "closing" | "closed" = "open";
  let t: unknown = null;
  const finish = () => { if (state === "closed") return; state = "closed"; if (t) { try { timers.clear(t); } catch { /* nada */ } } t = null; done(); };
  return {
    request(): boolean {
      if (state !== "open") return false;
      state = "closing"; onStart?.();
      try { t = timers.set(finish, ms); } catch { finish(); }   // si no hay temporizador, nunca se queda a medias en «cerrando»: se cierra ya
      return true;
    },
    force(): void { finish(); },
    get state() { return state; },
  };
}

/** Alto del teclado como fracción de la pantalla (medido: 563 de 1080) y el aire mínimo entre el punto tocado y el teclado (40 px). */
const KB_FRAC = 563 / 1080;
const KB_AIR = 40 / 1080;

/** Dónde sale el teclado según la altura del toque (0 arriba … 1 abajo; sin dato, abajo). Como gamescope centra las ventanas encogidas no se puede
 *  subir la app (medido 29-nov): se mueve el teclado. En la franja central ninguna posición deja aire con el alto normal, así que se compacta. */
export function kbPlacement(y?: number | null): { top: boolean; compact: boolean } {
  if (typeof y !== "number" || !Number.isFinite(y)) return { top: false, compact: false };
  if (y <= 1 - KB_FRAC - KB_AIR) return { top: false, compact: false };
  if (y >= KB_FRAC + KB_AIR) return { top: true, compact: false };
  return { top: y > 0.5, compact: true };
}
