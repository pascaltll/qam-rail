// Lo común de nuestras páginas sobre una app de escritorio (teclado grande y cambiador): fondo transparente, escudo sobre lo que pinta Steam y el orden
// medido el 25-nov: 1) se oculta lo de Steam; 2) se espera a que acabe su fundido; 3) sube el overlay (`ready`); 4) entra el contenido (`pre` pasa a false).
// Si el overlay sube antes, la pantalla de inicio de Steam se ve ~0,5 s sobre la app.
import { useCallback, useEffect, useRef, useState } from "react";

import { createFooterHider } from "./kbFooter";
import { createShield, effectiveOpacity, finishFades, waitSettled } from "./kbShield";

/** `stale`: la ruta salió del historial de Steam sin abrirla nosotros (no se toca nada). `onFooter`: alto de la leyenda de Steam que no se pudo ocultar. `fast`: no espera al fundido de Steam. */
export function useOverlayPage(stale: boolean, ready: () => Promise<unknown> | unknown, onFooter?: (h: number) => void, fast = false): { hooked: (el: HTMLDivElement | null) => void; pre: boolean } {
  const saved = useRef<Array<[HTMLElement, string]>>([]);
  const root = useRef<HTMLDivElement | null>(null);
  const [pre, setPre] = useState(true);
  const hooked = useCallback((el: HTMLDivElement | null) => {
    if (el) { for (let p: HTMLElement | null = el; p; p = p.parentElement) { saved.current.push([p, p.style.background]); p.style.background = "transparent"; } }
    else { for (const [p, bg] of saved.current) p.style.background = bg; saved.current = []; }
    root.current = el;
  }, []);
  useEffect(() => {
    const el = root.current;
    if (stale || !el) return undefined;
    const shield = createShield(el);
    const hider = createFooterHider(el.ownerDocument);
    const run = () => { shield.apply(); const h = hider.tick(); onFooter?.(h); };
    run();
    const iv = window.setInterval(run, 300);   // Steam puede repintar lo suyo
    let gone = false;
    let t: number | undefined;
    const w = waitSettled(() => { if (fast) finishFades(el); return effectiveOpacity(el); }, fast ? { every: 25 } : {});
    void w.done.then(() => (gone ? undefined : ready())).then(() => { if (!gone) t = window.setTimeout(() => { if (!gone) setPre(false); }, 60); });
    return () => { gone = true; w.cancel(); window.clearInterval(iv); if (t) window.clearTimeout(t); shield.restore(); hider.restore(); };
  }, [stale]);
  return { hooked, pre };
}
