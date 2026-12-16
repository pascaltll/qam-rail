// Mete el bloque de Forge en la lista de Descargas de Steam: la página es una clase; se envuelve su `render` una sola vez.
// Si Steam la cambia y no se encuentra, la página queda como siempre.
import { insertBeforeSections } from "./forgeModel";

interface Fiber { tag: number; child: Fiber | null; sibling: Fiber | null; memoizedProps?: Record<string, unknown>; type: unknown; stateNode: unknown }
type Render = ((this: unknown) => unknown) & { qrForge?: boolean };
let undo: (() => void) | null = null;

/** Busca la página debajo de `host` y la parchea. Devuelve false si todavía no está montada. */
export function patchDownloads(host: Element, block: () => { key: string }): boolean {
  const key = Object.keys(host).find((k) => k.startsWith("__reactFiber"));
  const stack: Fiber[] = key ? [(host as unknown as Record<string, Fiber>)[key]] : [];
  for (let n = 0; stack.length && n < 3000; n++) {
    const f = stack.pop()!;
    if (f.tag === 1 && f.memoizedProps && "bInGamepadUI" in f.memoizedProps) {
      const proto = (f.type as { prototype: { render: Render } }).prototype;
      const instance = f.stateNode as { forceUpdate: () => void };
      if (!proto.render.qrForge) {
        const orig = proto.render;
        const patched: Render = function (this: unknown) {
          const out = orig.call(this);
          try { insertBeforeSections(out, block()); } catch { /* la página, como siempre */ }
          return out;
        };
        patched.qrForge = true;
        proto.render = patched;
        undo = () => { if (proto.render === patched) proto.render = orig; };
        instance.forceUpdate();
      }
      return true;
    }
    if (f.sibling) stack.push(f.sibling);
    if (f.child) stack.push(f.child);
  }
  return false;
}

export function unpatchDownloads(): void {
  undo?.();
  undo = null;
}
