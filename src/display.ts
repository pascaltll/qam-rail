// Qué pantalla se usa. Se pregunta al sistema (backend): por el ancho no se distingue, porque Steam puede enviar a la TV
// 1920x1080, lo mismo que mide la pantalla del equipo (medido el 30-nov).
import { callable } from "@decky/api";
import { tickEvery } from "./ticker";

export interface DisplayState { external: boolean; internal: boolean; vrrCapable: boolean | null }
const OWN: DisplayState = { external: false, internal: true, vrrCapable: null };
const displayState = callable<[], { ok: boolean; external?: boolean; internal?: boolean; vrr_capable?: boolean | null }>("display_state");

let current: DisplayState = OWN;
const listeners = new Set<() => void>();
export const display = (): DisplayState => current;
export const onDisplayChange = (f: () => void): (() => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

/** Fija el estado (lo usa el vigilante; las pruebas lo llaman directamente). */
export function setDisplay(next: DisplayState = OWN): void {
  if (next.external === current.external && next.internal === current.internal && next.vrrCapable === current.vrrCapable) return;
  current = next;
  listeners.forEach((f) => f());
}

export async function refreshDisplay(): Promise<void> {
  const r = await displayState().catch(() => null);
  if (r?.ok) setDisplay({ external: !!r.external, internal: !!r.internal, vrrCapable: r.vrr_capable ?? null });
}

export function startDisplayState(ms = 5000): () => void {
  void refreshDisplay();
  return tickEvery(() => { void refreshDisplay(); }, ms);
}
