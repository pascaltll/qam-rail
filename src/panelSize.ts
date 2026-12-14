// Alto del panel: fijo en la consola; con la imagen en la TV ocupa todo el alto, entre la barra de arriba y la leyenda de botones.
export const PANEL_H = 404;
export const PANEL_TOP = 44;      // donde lo ancla `dockRight`
export const PANEL_BOTTOM = 52;   // leyenda de botones de Steam y un respiro

/** Puro (probado). `viewH` es el alto lógico de la página donde se dibuja el panel. */
export function panelHeight(tv: boolean, viewH: number | undefined): number {
  if (!tv || !viewH) return PANEL_H;
  return Math.max(PANEL_H, Math.round(viewH - PANEL_TOP - PANEL_BOTTOM));
}

// Estilo «Barras»: con un juego Steam oculta la barra de arriba y el panel sube a ese hueco; si además viste las franjas,
// las instrucciones se van a la izquierda y el panel baja hasta el borde.
export const TALL_LIFT = 35;     // cuánto sube con juego (queda a 8 px del borde)
export const TALL_EXTRA = 48;    // cuánto crece solo por subir (termina sobre la franja de abajo)
export const BOTTOM_EXTRA = 40;  // lo que ocupaba la franja de abajo
/** Puro (probado). En la TV el alto ya se calcula aparte: ahí no se toca. */
export function panelView(bars: boolean, dressed: boolean, inGame: boolean, h: number): { lift: number; height: number } {
  if (!bars || h !== PANEL_H) return { lift: 0, height: h };
  const bottom = dressed ? BOTTOM_EXTRA : 0;
  if (inGame) return { lift: TALL_LIFT, height: h + TALL_EXTRA + bottom };
  return { lift: 0, height: dressed ? h + BOTTOM_EXTRA + 13 : h };
}
