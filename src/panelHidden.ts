// ¿Está el panel escondido (montado pero no a la vista)? Mientras lo está, sus secciones no trabajan: los sondeos
// consultan `useVisible()` y se paran. Ver keepMounted.ts.
import { useEffect, useState } from "react";

let hidden = false;
const subs = new Set<() => void>();
export const isPanelHidden = (): boolean => hidden;
export function setPanelHidden(v: boolean): void {
  if (v === hidden) return;
  hidden = v;
  subs.forEach((f) => { try { f(); } catch { /* cada uno a lo suyo */ } });
}
export const subscribePanelHidden = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function usePanelHidden(): boolean {
  const [v, set] = useState(hidden);
  useEffect(() => { set(hidden); return subscribePanelHidden(() => set(hidden)); }, []);
  return v;
}
