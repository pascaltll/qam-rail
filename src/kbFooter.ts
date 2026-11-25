// La barra de leyenda de Steam (MENU / BORRAR / ESPACIO…) flota sobre cualquier ruta (z-index 7000, pegada abajo): el teclado no puede taparla,
// así que antes dejaba 68 px de margen. Mientras el teclado está abierto se oculta y la misma leyenda va dentro de la barra del teclado.
// No se busca por nombre de clase (Steam los cambia con cada versión): se reconoce por lo que es (absoluta, pegada abajo, ancha y baja).

export interface Box { bottom: number; width: number; height: number }

/** ¿Parece la barra de leyenda de Steam? Posición absoluta/fija, pegada al borde de abajo, casi todo el ancho y entre 20 y 72 px de alto. */
export function looksLikeFooter(r: Box, position: string, vw: number, vh: number): boolean {
  return (position === "absolute" || position === "fixed") && r.bottom >= vh - 1.5 && r.bottom <= vh + 1.5 && r.height >= 20 && r.height <= 72 && r.width >= vw * 0.85;
}

/** La barra de leyenda de este documento (null si no hay, o si lo que hay abajo es nuestro propio teclado). */
export function findFooter(doc: Document): HTMLElement | null {
  const view = doc.defaultView;
  if (!view) return null;
  const vw = view.innerWidth, vh = view.innerHeight;
  let n = doc.elementFromPoint(vw / 2, vh - 3) as HTMLElement | null;
  for (let i = 0; n && i < 4; n = n.parentElement, i++) {
    if (n.closest?.(".qk-wrap")) return null;
    const r = n.getBoundingClientRect();
    if (looksLikeFooter(r, view.getComputedStyle(n).position, vw, vh)) return n;
  }
  return null;
}

export interface FooterHider {
  /** Mira la leyenda y la oculta (si Steam la vuelve a pintar, otra vez). Devuelve los px que hay que reservar abajo si no se pudo ocultar (0 = oculta o no hay). */
  tick(): number;
  /** Devuelve la leyenda como estaba. */
  restore(): void;
}

export function createFooterHider(doc: Document): FooterHider {
  let el: HTMLElement | null = null;
  let prev: { value: string; priority: string } | null = null;
  const hide = (e: HTMLElement): void => {
    if (el !== e) { restore(); el = e; prev = { value: e.style.getPropertyValue("display"), priority: e.style.getPropertyPriority("display") }; }
    e.style.setProperty("display", "none", "important");
  };
  const restore = (): void => {
    if (el) {
      try { if (prev && prev.value) el.style.setProperty("display", prev.value, prev.priority); else el.style.removeProperty("display"); } catch { /* nada */ }
    }
    el = null; prev = null;
  };
  return {
    tick() {
      try {
        if (el && !el.isConnected) { el = null; prev = null; }
        const f = el ?? findFooter(doc);
        if (!f) return 0;
        hide(f);
        const hidden = doc.defaultView?.getComputedStyle(f).display === "none";
        return hidden ? 0 : Math.round(f.getBoundingClientRect().height);
      } catch { return 0; }
    },
    restore,
  };
}
