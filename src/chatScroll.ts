// Recorrer el historial con la cruceta.

export const CHAT_STEP = 140;

/** Puro (probado): a dónde va el historial; `null` = ya está en el borde (o cabe entero) y el foco debe salir. */
export function scrollStep(top: number, height: number, client: number, dir: "up" | "down", step = CHAT_STEP): number | null {
  const max = Math.max(0, height - client);
  if (dir === "up") return top > 1 ? Math.max(0, top - step) : null;
  return top < max - 1 ? Math.min(max, top + step) : null;
}
