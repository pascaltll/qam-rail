// Distribución española del teclado del panel y su lógica (pura, sin interfaz: se prueba aparte).

/** Una tecla: [normal, con Mayús, con AltGr]. */
export type Key = [base: string, shift?: string, alt?: string];

/** Columnas de la rejilla (dev.119): todas las filas del teclado suman lo mismo, así ↑/↓ con la cruceta suben y bajan recto, como en el teclado de Xbox. */
export const GRID_COLS = 10;

export const ROWS: Key[][] = [
  [["1", "!", "|"], ["2", '"', "@"], ["3", "·", "#"], ["4", "$", "~"], ["5", "%", "€"], ["6", "&", "¬"], ["7", "/"], ["8", "("], ["9", ")"], ["0", "="]],
  [["q"], ["w"], ["e"], ["r"], ["t"], ["y"], ["u"], ["i"], ["o"], ["p"]],
  [["a"], ["s"], ["d"], ["f"], ["g"], ["h"], ["j"], ["k"], ["l"], ["ñ"]],
  [["z"], ["x"], ["c"], ["v"], ["b"], ["n"], ["m"]],
];

/** Acciones del teclado que no son un carácter de la distribución. */
export type ActId = "shift" | "bksp" | "sym" | "abc" | "more" | "space" | "enter" | "comma" | "dot" | "left" | "right";
/** Una casilla de la rejilla: una fila de ROWS (`row`) o una acción, con su ancho en columnas. */
export type Cell = { row: number; w?: never } | { act: ActId; w: number };

/** Distribución de la página de letras: cada fila suma GRID_COLS (se comprueba en las pruebas). */
export const MAIN_LAYOUT: Cell[][] = [
  [{ row: 0 }],
  [{ row: 1 }],
  [{ row: 2 }],
  [{ act: "shift", w: 1 }, { row: 3 }, { act: "bksp", w: 2 }],
  [{ act: "sym", w: 1.5 }, { act: "more", w: 1.5 }, { act: "comma", w: 1 }, { act: "space", w: 3 }, { act: "dot", w: 1 }, { act: "enter", w: 2 }],
];

/** Página de símbolos y números (RT en el mando): números arriba, signos habituales debajo. Un solo carácter por tecla; «.» y «,» están en la página de letras. */
export const SYMBOL_ROWS: string[][] = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["@", "#", "$", "%", "&", "*", "-", "+", "=", "_"],
  ["(", ")", "[", "]", "{", "}", "<", ">", "/", "\\"],
  ["!", "?", "¿", "¡", ":", ";", "'", '"', "~", "|"],
];
export const SYMBOL_LAYOUT: Cell[] = [
  { act: "abc", w: 2 }, { act: "left", w: 1 }, { act: "space", w: 3 }, { act: "right", w: 1 }, { act: "bksp", w: 1 }, { act: "enter", w: 2 },
];

/** Ancho total de una fila de casillas (las filas de ROWS cuentan una columna por tecla). */
export function layoutWidth(cells: Cell[]): number {
  return cells.reduce((n, c) => n + ("act" in c ? c.w : ROWS[c.row].length), 0);
}

/** Carácter de una tecla según las capas activas (AltGr manda sobre Mayús si la tecla lo tiene). */
export function keyChar(k: Key, shift: boolean, alt: boolean): string {
  if (alt && k[2]) return k[2];
  if (shift) return k[1] ?? k[0].toUpperCase();
  return k[0];
}

/** Lo que muestra la línea de vista previa tras una tecla: texto, borrar o Intro (nueva línea). Se limita a los últimos 80 caracteres. */
export function mirror(buf: string, ev: { text?: string; key?: string }): string {
  let out = buf;
  if (ev.text) out += ev.text;
  else if (ev.key === "BackSpace") out = out.slice(0, -1);
  else if (ev.key === "Return") out = "";
  return out.slice(-80);
}

/** Acción del teclado grande para un botón del mando (códigos de GamepadButton de @decky/ui); null si no es de teclado. */
export type PadAction = { kind: "shift" } | { kind: "symbols" } | { kind: "caps" } | { kind: "key"; key: string };

export function padAction(button: number | undefined): PadAction | null {
  switch (button) {
    case 7: return { kind: "shift" };               // LT = Mayús
    case 8: return { kind: "symbols" };             // RT = símbolos
    case 15: return { kind: "caps" };               // L3 = Bloq Mayús
    case 5: return { kind: "key", key: "Left" };    // LB = cursor ←
    case 6: return { kind: "key", key: "Right" };   // RB = cursor →
    default: return null;
  }
}
