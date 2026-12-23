// Abrir y minimizar en la mesa: una hoja de papel va de la ficha a la pantalla entera (abrir) o vuelve a su tarjeta (minimizar). Tapa el cambio de
// ventana de gamescope, que es un corte seco. Solo mueve transform y opacity de UNA capa: la app no cambia de tamaño y la página no se recompone.
import { fxStyle } from "./fx";

export interface Box { x: number; y: number; w: number; h: number }
export const OPEN_MS = 200;
export const HIDE_MS = 190;
export const CURVE = "cubic-bezier(.2,.8,.2,1)";

/** Puro: la hoja (del tamaño de la pantalla, con origen arriba a la izquierda) puesta encima de `b`. */
export const sheetAt = (b: Box, vw: number, vh: number): string => `translate3d(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px,0) scale(${(b.w / vw).toFixed(4)},${(b.h / vh).toFixed(4)})`;

const still = (el: HTMLElement): boolean => {
  if (fxStyle() === "no" || typeof el.animate !== "function") return true;
  try { return !!el.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion:reduce)").matches; } catch { return false; }
};

/** Mueve la hoja. «abrir» la deja puesta; «guardar» la quita. Sin animaciones queda directamente en su final. */
export function fly(sheet: HTMLElement, from: HTMLElement | null, dir: "abrir" | "guardar"): Promise<void> {
  const open = dir === "abrir";
  const end = () => { sheet.style.visibility = open ? "visible" : "hidden"; };
  sheet.style.visibility = "visible";
  for (const a of sheet.getAnimations?.() ?? []) a.cancel();
  if (!from || still(sheet)) { end(); return Promise.resolve(); }
  const s = sheet.getBoundingClientRect(), b = from.getBoundingClientRect();   // una sola lectura, antes de mover nada
  const small = { transform: sheetAt({ x: b.left - s.left, y: b.top - s.top, w: b.width, h: b.height }, s.width || 1, s.height || 1), opacity: open ? 0.5 : 0 };
  const full = { transform: "none", opacity: 1 };
  const keys = open ? [small, { ...full, offset: undefined }] : [full, { transform: small.transform, opacity: 1, offset: 0.8 }, small];
  const a = sheet.animate(keys as Keyframe[], { duration: open ? OPEN_MS : HIDE_MS, easing: CURVE });
  const inner = sheet.firstElementChild as HTMLElement | null;
  inner?.animate?.(open ? [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: 0.45 }, { opacity: 0 }], { duration: open ? OPEN_MS : HIDE_MS });
  return a.finished.then(end, () => undefined);   // cancelada = empezó otra: esa pone el final
}
