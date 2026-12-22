// Steam en pequeño, para comprobar por dónde se mueve el mando sin abrir Steam. Reglas leídas de su `steamui` (FocusNavigation, 17-12-2026):
// - un Focusable solo es parada si tiene onActivate; si no, vale por sus hijos;
// - la pulsación sube desde el foco: cada contenedor prueba primero su movimiento (columna, fila, rejilla) y luego su onGamepadDirection;
// - un onGamepadDirection que no devuelve `false` se queda la pulsación.
// Sin medidas en jsdom, una rejilla se recorre en orden con cualquier dirección.
import { act, createElement, forwardRef } from "react";

export const UP = 9, DOWN = 10, LEFT = 11, RIGHT = 12;
interface Node { flow?: string; stop: boolean; off: boolean; dir?: (e: unknown) => unknown }
const nodes = new WeakMap<Element, Node>();

type P = Record<string, unknown>;
const control = (tag: string, always: boolean) => forwardRef<HTMLElement, P>(({ children, className, style, onActivate, onClick, onGamepadDirection, childFocusDisabled, ...r }, ref) => {
  const stop = always || !!onActivate;
  const plain = Object.fromEntries(Object.entries(r).filter(([k]) => /^(data-|aria-|role$|title$|disabled$)/.test(k)));
  return createElement(tag, {
    ...plain, className, style, "data-nav": "1", tabIndex: stop ? 0 : undefined, onClick: onActivate ?? onClick,
    ref: (el: HTMLElement | null) => {
      if (el) nodes.set(el, { flow: r["flow-children"] as string, stop, off: !!childFocusDisabled, dir: onGamepadDirection as Node["dir"] });
      if (typeof ref === "function") ref(el); else if (ref) ref.current = el;
    },
  } as never, tag === "input" ? undefined : (children as never));
});
export const Focusable = control("div", false), DialogButton = control("button", true), TextField = control("input", true);

const kids = (el: Element): Element[] => [...el.querySelectorAll("[data-nav]")].filter((x) => x.parentElement?.closest("[data-nav]") === el);
const stopIn = (el: Element, last: boolean): Element | null => {
  const n = nodes.get(el);
  if (n?.stop) return el;
  if (n?.off) return null;
  const l = kids(el); if (last) l.reverse();
  for (const k of l) { const s = stopIn(k, last); if (s) return s; }
  return null;
};
const LAYOUT: Record<string, string> = { row: "row", column: "column", grid: "grid" };   // «horizontal» no existe para Steam: mira el estilo
const layout = (el: HTMLElement): string => LAYOUT[nodes.get(el)?.flow ?? ""]
  ?? (el.style.display === "grid" ? "grid" : el.style.display === "flex" && el.style.flexDirection !== "column" ? (el.style.flexWrap === "wrap" ? "grid" : "row") : "column");

/** Dónde acaba el foco al pulsar. */
export function press(from: Element, button: number): Element {
  (from as HTMLElement).focus();
  for (let el: Element | null = from, below: Element | null = null; el; below = el, el = el.parentElement?.closest("[data-nav]") ?? null) {
    const f = layout(el as HTMLElement), d = button === UP || button === LEFT ? -1 : 1, vertical = button === UP || button === DOWN;
    const list = kids(el);
    if (below && list.length > 1 && (f === "grid" || (f === "column") === vertical)) {
      for (let i = list.indexOf(below) + d; i >= 0 && i < list.length; i += d) { const s = stopIn(list[i], d < 0); if (s) return s; }
    }
    const dir = nodes.get(el)?.dir;
    let used = false;
    if (dir) act(() => { used = dir({ detail: { button }, stopPropagation: () => undefined, preventDefault: () => undefined }) !== false; });
    if (used) { const now = from.ownerDocument.activeElement; return now && nodes.get(now)?.stop ? now : from; }
  }
  return from;
}

export const stopsIn = (root: Element): Element[] => [...root.querySelectorAll("[data-nav]")].filter((e) => {
  if (!nodes.get(e)!.stop) return false;
  for (let p = e.parentElement; p && p !== root; p = p.parentElement) if (nodes.get(p)?.off || p.style.display === "none") return false;
  return true;
});
export const nameOf = (e: Element): string => (e.getAttribute("aria-label") ?? e.textContent ?? "").slice(0, 40);

/** Paradas a las que no se llega desde otra: «desde ✗ hasta». Vacío = se va y se vuelve entre todas. */
export function islands(stops: Element[]): string[] {
  const out: string[] = [];
  const next = new Map<Element, Set<Element>>();
  const go = (a: Element) => { let s = next.get(a); if (!s) next.set(a, s = new Set([UP, DOWN, LEFT, RIGHT].map((b) => press(a, b)))); return s; };
  for (const a of stops) {
    const seen = new Set([a]), todo = [a];
    while (todo.length) for (const to of go(todo.pop()!)) if (!seen.has(to)) { seen.add(to); todo.push(to); }
    for (const b of stops) if (!seen.has(b)) out.push(`${nameOf(a)} ✗ ${nameOf(b)}`);
  }
  return out;
}
