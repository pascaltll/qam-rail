// Toque o pulsación larga en una ficha: tocar abre, mantener saca el menú. Si el dedo se mueve (va a desplazar la lista) no pasa nada de eso.
import { useRef } from "react";

import { useTap } from "./tap";

export const LONG_MS = 650;
/** px que puede bailar el dedo sin dejar de ser una pulsación. */
export const SLOP_PX = 12;
type Pt = { clientX?: number; clientY?: number };

export function useLongPress(onTap: () => void, onMenu?: () => void): { tap: (ev?: unknown) => void; menu: Record<string, unknown> } {
  const long = useRef(false);
  const timer = useRef<number | null>(null);
  const at = useRef<[number, number]>([0, 0]);
  const tap = useTap(() => { if (long.current) { long.current = false; return; } onTap(); });
  if (!onMenu) return { tap, menu: {} };
  const stop = () => { if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; } };
  const start = (e?: Pt) => {
    long.current = false; stop();
    at.current = [e?.clientX ?? 0, e?.clientY ?? 0];
    timer.current = window.setTimeout(() => { long.current = true; timer.current = null; onMenu(); }, LONG_MS);
  };
  const move = (e?: Pt) => { if (timer.current !== null && Math.hypot((e?.clientX ?? 0) - at.current[0], (e?.clientY ?? 0) - at.current[1]) > SLOP_PX) stop(); };
  return { tap, menu: { onSecondaryButton: onMenu, onSecondaryActionDescription: "Opciones", onPointerDown: start, onPointerMove: move, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop } };
}
