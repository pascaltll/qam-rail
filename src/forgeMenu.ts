// Entrada «Forge» en el menú izquierdo de Steam, debajo de Biblioteca. Se envuelve el componente que pinta la lista; si algo no
// cuadra (Steam cambió), el menú queda como siempre.
import { getGamepadNavigationTrees } from "@decky/ui";
import { insertAfterRoute } from "./forgeModel";

interface Fiber { type: unknown; alternate: Fiber | null; return: Fiber | null; child: Fiber | null; sibling: Fiber | null; memoizedProps?: Record<string, unknown> }

/** El componente que pinta las opciones: el primer antepasado de «Biblioteca» que recibe `menuOpen`. */
function menuFiber(): Fiber | null {
  const trees = getGamepadNavigationTrees() as Array<{ id?: unknown; m_ID?: unknown; m_Root?: { m_element?: Element | null } }> | undefined;
  const el = trees?.find((x) => String(x.id ?? x.m_ID).startsWith("MainNavMenu"))?.m_Root?.m_element as unknown as Record<string, Fiber> | undefined;
  const key = el && Object.keys(el).find((k) => k.startsWith("__reactFiber"));
  let top: Fiber | null = key ? el![key] : null;
  for (let i = 0; top?.return && i < 8; i++) top = top.return;
  const stack: Fiber[] = top?.child ? [top.child] : [];
  for (let n = 0; stack.length && n < 4000; n++) {
    const f = stack.pop()!;
    if (f.memoizedProps?.route === "/library") {
      let up: Fiber | null = f;
      while (up && !(typeof up.type === "function" && up.memoizedProps && "menuOpen" in up.memoizedProps)) up = up.return;
      return up;
    }
    if (f.sibling) stack.push(f.sibling);
    if (f.child) stack.push(f.child);
  }
  return null;
}

/** Pone la entrada; reintenta mientras el menú no exista. Devuelve cómo quitarla. */
export function addForgeMenu(extra: { route: string; label: string; icon: unknown }): () => void {
  let undo: (() => void) | null = null;
  let timer = 0;
  let tries = 0;
  const attempt = () => {
    try {
      const fiber = menuFiber();
      if (fiber) {
        const orig = fiber.type as (p: unknown) => unknown;
        const patched = (props: unknown) => {
          const out = orig(props);
          try { insertAfterRoute(out, "/library", extra); } catch { /* el menú, como siempre */ }
          return out;
        };
        const both = [fiber, fiber.alternate].filter(Boolean) as Fiber[];
        both.forEach((f) => { f.type = patched; });
        undo = () => [...both, fiber.alternate].forEach((f) => { if (f && f.type === patched) f.type = orig; });
        return;
      }
    } catch { /* se reintenta */ }
    if (++tries < 20) timer = window.setTimeout(attempt, 3000);
  };
  attempt();
  return () => { window.clearTimeout(timer); undo?.(); undo = null; };
}
