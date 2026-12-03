// dev.178 · Doble pulsación del botón QAM → volver al inicio de Steam (las apps siguen abiertas).
// Un solo pulso puede llamar varias veces a MenuStore (OpenSideMenu + ToggleSideMenu): lo que llega a menos de `dedupeMs` es el mismo pulso.

export type PressKind = "repeat" | "single" | "double";

/** Puro (probado). `press(now)` dice si es eco del mismo pulso, un pulso suelto o el segundo de una doble pulsación. */
export function doublePress(dedupeMs = 120, windowMs = 500) {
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
