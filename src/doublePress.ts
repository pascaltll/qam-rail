// dev.178 · Doble pulsación del botón QAM → volver al inicio de Steam (las apps siguen abiertas).
// Un solo pulso puede llamar varias veces a MenuStore (OpenSideMenu + ToggleSideMenu): lo que llega a menos de `dedupeMs` es el mismo pulso.

export type PressKind = "repeat" | "single" | "double";

/** Puro (probado). `press(now)` dice si es eco del mismo pulso, un pulso suelto o el segundo de una doble pulsación. */
// dev.179: 500 → 850 ms. Medido en la Ally (3-dic): al abrirse el panel, la segunda pulsación llega a MenuStore 0,5–1 s después; solo 1 de 4 dobles entraba.
export const DOUBLE_WINDOW_MS = 850;
export function doublePress(dedupeMs = 120, windowMs = DOUBLE_WINDOW_MS) {
  let last = -Infinity;   // último pulso real
  let armed = false;      // el último pulso puede ser el primero de un doble
  return {
    press(now: number): { kind: PressKind; gap: number } {
      const gap = now - last;
      if (gap < dedupeMs) return { kind: "repeat", gap };
      last = now;
      if (armed && gap <= windowMs) { armed = false; return { kind: "double", gap }; }
      armed = true;
      return { kind: "single", gap };
    },
  };
}
