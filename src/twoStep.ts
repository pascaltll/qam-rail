// Dibujado en dos pasos: no quita trabajo, lo reparte para que el panel aparezca antes (probado a mano el 15-12).
// Se apaga para comparar con localStorage «qam-rail:two-step» = «off».

export const twoStep = (): boolean => { try { return window.localStorage?.getItem("qam-rail:two-step") !== "off"; } catch { return true; } };

type Win = { requestAnimationFrame(f: () => void): number; cancelAnimationFrame(n: number): void };

/** Llama a `f` cuando ya se pintó un fotograma; si la ventana no dibuja, a los 250 ms. Devuelve cómo cancelarlo. */
export function afterPaint(win: Win, f: () => void): () => void {
  let done = false, frame = 0;
  const run = () => { if (!done) { done = true; clearTimeout(fallback); f(); } };
  const fallback = setTimeout(run, 250);
  frame = win.requestAnimationFrame(() => { frame = win.requestAnimationFrame(run); });
  return () => { done = true; clearTimeout(fallback); win.cancelAnimationFrame(frame); };
}
