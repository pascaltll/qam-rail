// Gestos de borde del táctil (dev.125/126): qué hace cada borde. Lógica pura; el backend es `pad_edges` (touch-scroll.json → edges).
export type Edge = "top" | "bottom" | "left" | "right";
export type EdgeAction = "none" | "qam" | "keyboard" | "switcher" | "recents" | "back" | "home" | "notifications";
export type EdgeTable = Record<Edge, EdgeAction>;
export interface EdgeState { on: boolean; table: EdgeTable }

export const EDGES: readonly Edge[] = ["top", "bottom", "left", "right"];
/** Acciones que de verdad ejecuta la interfaz hoy; el resto el backend solo las anota, así que no se ofrecen al ciclar. */
export const EDGE_CYCLE: readonly EdgeAction[] = ["none", "qam", "keyboard", "switcher", "recents"];
const EDGE_NAME: Record<Edge, string> = { top: "Arriba", bottom: "Abajo", left: "Izquierda", right: "Derecha" };
const ACTION_NAME: Record<EdgeAction, string> = { none: "nada", qam: "QAM", keyboard: "teclado", switcher: "app anterior", recents: "ver apps", back: "atrás", home: "inicio", notifications: "avisos" };

export const edgeName = (e: Edge): string => EDGE_NAME[e];
export const actionName = (a: EdgeAction): string => ACTION_NAME[a] ?? "nada";
export const isConnected = (a: EdgeAction): boolean => EDGE_CYCLE.includes(a);
/** Siguiente acción al pulsar el botón de un borde; una acción aún sin función (p. ej. «cambiar app») pasa a «nada». */
export const nextAction = (a: EdgeAction): EdgeAction => {
  const i = EDGE_CYCLE.indexOf(a);
  return i < 0 ? "none" : EDGE_CYCLE[(i + 1) % EDGE_CYCLE.length];
};
export const edgeLabel = (e: Edge, a: EdgeAction): string => `${EDGE_NAME[e]}: ${ACTION_NAME[a] ?? "nada"}${isConnected(a) ? "" : " (sin función)"}`;
