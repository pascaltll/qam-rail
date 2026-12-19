// «Libreta» en las columnas de plugins: cada plugin trae sus colores (texto blanco, bloques oscuros), así que no se puede
// vestir por nombres de clase. Se mira lo que se pinta: fondo oscuro sin color → papel; texto claro → tinta; lo que tiene
// color (fichas de iconos, interruptores encendidos) se queda como está, con su contenido.
import { INK } from "./note";

export type Rgba = [number, number, number, number];
export const rgba = (s: string): Rgba => {
  const n = (s.match(/[\d.]+/g) ?? []).map(Number);
  return n.length >= 3 ? [n[0], n[1], n[2], n[3] ?? 1] : [0, 0, 0, 0];
};
const light = ([r, g, b]: Rgba) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
const chroma = ([r, g, b]: Rgba) => Math.max(r, g, b) - Math.min(r, g, b);
// Los bloques oscuros de Steam son casi grises (≤ 20); las fichas de color, aun las apagadas, pasan de 28.
const vivid = (c: Rgba) => chroma(c) > 60;

export interface Paint { background?: string; color?: string; keep: boolean }
/** Puro (probado). keep = se está sobre un fondo de color y no se toca nada de dentro. */
export function paintFor(bg: Rgba, fg: Rgba, small: boolean, control: boolean, keep: boolean): Paint {
  const out: Paint = { keep };
  if (bg[3] > 0.5 && chroma(bg) > 28) out.keep = true;
  else if (bg[3] > 0.04 && light(bg) < 0.45) { out.background = small ? "#d9cfb6" : control ? "#efe8d6" : "#fbf8ef"; out.keep = false; }
  // Velos claros de Steam (pista de interruptor apagado, campos): sobre papel no se ven.
  else if (bg[3] > 0.04 && bg[3] < 0.5 && light(bg) > 0.8 && !keep) out.background = small ? "#d9cfb6" : "#efe8d6";
  if (out.keep) return out;
  if (vivid(fg)) { if (light(fg) > 0.55) out.color = `rgb(${fg.slice(0, 3).map((v) => Math.round(v * 0.5)).join(",")})`; }
  else if (light(fg) > 0.5) out.color = INK;
  return out;
}

const MARK = "data-qr-tinta";
const SKIP = /^(IMG|CANVAS|VIDEO|STYLE|SCRIPT)$/i;
const PROPS = ["background-color", "color", "-webkit-text-fill-color", "box-shadow"];

/** Entinta lo que haya dentro de `root` y lo que vaya apareciendo. Devuelve cómo pararlo. */
export function inkify(root: HTMLElement): () => void {
  const win = root.ownerDocument.defaultView;
  if (!win) return () => {};
  const css = root.ownerDocument.createElement("style");
  // Sin transiciones (se leería el color a medias) y el foco del mando marcado con tinta.
  css.textContent = `[data-qr-entintado] *{transition:none!important;text-shadow:none!important}[data-qr-entintado] .gpfocus:not([data-qr-entintado]){outline:3px solid ${INK}!important;outline-offset:-1px}`;
  root.setAttribute("data-qr-entintado", "1");
  root.appendChild(css);

  const reset = (el: HTMLElement) => {
    for (const e of [el, ...el.querySelectorAll<HTMLElement>(`[${MARK}]`)]) {
      if (!e.hasAttribute(MARK)) continue;
      for (const p of PROPS) e.style.removeProperty(p);
      e.removeAttribute(MARK);
    }
  };
  const walk = (el: HTMLElement, keep: boolean) => {
    if (SKIP.test(el.tagName)) return;
    const s = win.getComputedStyle(el);
    const box = el.getBoundingClientRect();
    // Fichas con degradado: el color está en la imagen, no en el fondo.
    const flat = rgba(s.backgroundColor), grad = flat[3] === 0 ? /gradient\([^#]*?(rgba?\([^)]*\))/.exec(s.backgroundImage)?.[1] : undefined;
    const p = paintFor(grad ? rgba(grad) : flat, rgba(s.color), box.width > 0 && box.width < 80 && box.height < 50,
      !!el.closest?.("button, input, select, [role=button]"), keep);
    if (p.background) { el.style.setProperty("background-color", p.background, "important"); el.style.setProperty("box-shadow", "inset 0 0 0 1px rgba(42,38,33,.3)", "important"); el.setAttribute(MARK, "1"); }
    if (p.color) {
      el.style.setProperty("color", p.color, "important");
      el.style.setProperty("-webkit-text-fill-color", p.color, "important");
      el.setAttribute(MARK, "1");
    }
    for (const c of Array.from(el.children)) walk(c as HTMLElement, p.keep);
  };
  const all = () => { for (const c of Array.from(root.children)) walk(c as HTMLElement, false); };

  let pending = 0;
  const changed = new Set<HTMLElement>();
  const Observer = (win as unknown as { MutationObserver: typeof MutationObserver }).MutationObserver;
  const obs = new Observer((list) => {
    for (const m of list) changed.add((m.type === "attributes" ? m.target : root) as HTMLElement);
    if (pending) return;
    pending = win.setTimeout(() => {
      pending = 0;
      // Al cambiar de clase (interruptor, foco) se vuelve a mirar ese trozo con sus colores de verdad.
      for (const el of changed) if (el !== root && el.isConnected) reset(el);
      changed.clear();
      all();
    }, 60);
  });
  all();
  obs.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  return () => { obs.disconnect(); if (pending) win.clearTimeout(pending); reset(root); css.remove(); root.removeAttribute("data-qr-entintado"); };
}
