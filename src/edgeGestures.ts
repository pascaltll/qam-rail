// Gestos de borde del táctil (dev.125/126): qué hace cada borde. Lógica pura; el backend es `pad_edges` (touch-scroll.json → edges).
export type Edge = "top" | "bottom" | "left" | "right";
export type EdgeAction = "none" | "qam" | "keyboard" | "switcher" | "recents" | "back" | "home" | "notifications";
export type EdgeTable = Record<Edge, EdgeAction>;
export interface EdgeState { on: boolean; table: EdgeTable }

export const EDGES: readonly Edge[] = ["top", "bottom", "left", "right"];
/** Acciones con función; «avisos» el backend solo la anota, así que no se ofrece al ciclar. */
export const EDGE_CYCLE: readonly EdgeAction[] = ["none", "qam", "keyboard", "switcher", "recents", "back", "home"];
const EDGE_NAME: Record<Edge, string> = { top: "Arriba", bottom: "Abajo", left: "Izquierda", right: "Derecha" };
const ACTION_NAME: Record<EdgeAction, string> = { none: "nada", qam: "QAM", keyboard: "teclado", switcher: "app anterior", recents: "ver apps", back: "atrás", home: "volver a Steam", notifications: "avisos" };

export const isConnected = (a: EdgeAction): boolean => EDGE_CYCLE.includes(a);
/** Siguiente acción al pulsar el botón de un borde; una acción aún sin función (p. ej. «avisos») pasa a «nada». */
export const nextAction = (a: EdgeAction): EdgeAction => {
  const i = EDGE_CYCLE.indexOf(a);
  return i < 0 ? "none" : EDGE_CYCLE[(i + 1) % EDGE_CYCLE.length];
};
export const edgeLabel = (e: Edge, a: EdgeAction): string => `${EDGE_NAME[e]}: ${ACTION_NAME[a] ?? "nada"}${isConnected(a) ? "" : " (sin función)"}`;
