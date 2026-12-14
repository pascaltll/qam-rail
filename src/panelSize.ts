// Alto del panel: fijo en la consola; con la imagen en la TV ocupa todo el alto, entre la barra de arriba y la leyenda de botones.
export const PANEL_H = 404;
export const PANEL_TOP = 44;      // donde lo ancla `dockRight`
export const PANEL_BOTTOM = 52;   // leyenda de botones de Steam y un respiro

/** Puro (probado). `viewH` es el alto lógico de la página donde se dibuja el panel. */
export function panelHeight(tv: boolean, viewH: number | undefined): number {
  if (!tv || !viewH) return PANEL_H;
  return Math.max(PANEL_H, Math.round(viewH - PANEL_TOP - PANEL_BOTTOM));
}

// Estilo «Barras» con un juego: Steam oculta la barra de arriba, así que el panel sube a ese hueco.
export const TALL_LIFT = 35;   // cuánto sube (queda a 8 px del borde)
export const TALL_EXTRA = 48;  // cuánto crece (termina a 7 px de la franja de abajo)
/** Puro (probado). En la TV el alto ya se calcula aparte: ahí no se toca. */
export const tallPanel = (bars: boolean, inGame: boolean, h: number): boolean => bars && inGame && h === PANEL_H;
