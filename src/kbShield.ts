// Mientras el teclado grande está abierto, Steam sigue pintando SUS cosas sobre la app: la barra del reloj (arriba, z-index 6000), la leyenda (abajo, 7000),
// avisos y la pantalla de inicio de la página anterior, que se queda unos 0,5 s durante el fundido de la transición entre páginas (medido el 25-nov
// grabando la salida de gamescope: «Firefox desaparece»; y la barra de arriba oscurecía la barra del navegador). Todo eso son HERMANOS de la cadena de
// contenedores de nuestra ruta, así que se ocultan (visibility: hidden) mientras el teclado está abierto y se devuelven al cerrar.

const SKIP = /^(SCRIPT|STYLE|LINK|META)$/;

export interface Shield {
  /** Oculta lo que haya a los lados de la cadena de `el` (también lo que Steam añada después). Devuelve cuántos elementos se ocultaron en esta pasada. */
  apply(): number;
  /** Devuelve todo como estaba (el valor propio de `visibility` que tuviera cada elemento). */
  restore(): void;
}

export function createShield(el: HTMLElement): Shield {
  const saved = new Map<HTMLElement, { value: string; priority: string }>();
  return {
    apply() {
      let n = 0;
      try {
        const body = el.ownerDocument.body;
        for (let node: HTMLElement | null = el; node && node.parentElement && node !== body; node = node.parentElement) {
          for (const s of Array.from(node.parentElement.children) as HTMLElement[]) {
            if (s === node || SKIP.test(s.tagName) || saved.has(s)) continue;
            saved.set(s, { value: s.style.getPropertyValue("visibility"), priority: s.style.getPropertyPriority("visibility") });
            s.style.setProperty("visibility", "hidden", "important");
            n++;
          }
        }
      } catch { /* nunca debe romper el teclado */ }
      return n;
    },
    restore() {
      for (const [s, v] of saved) {
        try { if (v.value) s.style.setProperty("visibility", v.value, v.priority); else s.style.removeProperty("visibility"); } catch { /* nada */ }
      }
      saved.clear();
    },
  };
}

/** Opacidad efectiva de un elemento: el producto de las de él y sus ascendientes (la ruta de Steam entra con un fundido en un contenedor, no en la tecla). */
export function effectiveOpacity(el: HTMLElement): number {
  const view = el.ownerDocument.defaultView;
  let op = 1;
  for (let n: HTMLElement | null = el; n; n = n.parentElement) { const o = parseFloat(view?.getComputedStyle(n).opacity ?? "1"); op *= Number.isFinite(o) ? o : 1; }
  return op;
}

/** Lleva a su final los fundidos de los contenedores de Steam que envuelven a `el`: todo lo demás ya está oculto, así que solo eran espera (~0,5 s).
 *  Se usa `finish()`, que avisa a la página igual que si hubieran terminado solos. Devuelve cuántos había. */
export function finishFades(el: HTMLElement): number {
  let n = 0;
  for (let p: HTMLElement | null = el; p; p = p.parentElement) for (const a of p.getAnimations?.() ?? []) { try { a.finish(); n++; } catch { /* sin final (bucle): se deja */ } }
  return n;
}

export interface SettleTimers { set: (f: () => void, ms: number) => unknown; clear: (t: unknown) => void }
const defaultTimers: SettleTimers = { set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t as ReturnType<typeof setTimeout>) };

/** Espera a que la transición de Steam termine: la opacidad efectiva ≥ 0,99 durante `stable` lecturas seguidas (cada `every` ms) o, como máximo, `cap` ms.
 *  Si no se puede leer (error), no espera: es mejor subir el overlay que dejar el teclado sin verse. Devuelve cuánto esperó. */
export function waitSettled(read: () => number, opts: { every?: number; stable?: number; cap?: number } = {}, timers: SettleTimers = defaultTimers): { done: Promise<number>; cancel: () => void } {
  const every = opts.every ?? 50, stable = opts.stable ?? 3, cap = opts.cap ?? 900;
  let waited = 0, ok = 0, t: unknown = null, cancelled = false;
  let resolve!: (ms: number) => void;
  const done = new Promise<number>((r) => { resolve = r; });
  const step = (): void => {
    if (cancelled) return;
    let v = 1;
    try { v = read(); } catch { resolve(waited); return; }
    ok = v >= 0.99 ? ok + 1 : 0;
    if (ok >= stable || waited >= cap) { resolve(waited); return; }
    waited += every;
    t = timers.set(step, every);
  };
  step();
  return { done, cancel: () => { cancelled = true; if (t) { try { timers.clear(t); } catch { /* nada */ } } resolve(waited); } };
}
