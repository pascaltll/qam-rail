// Cambiador de apps (dev.131): qué tarjetas se muestran. Puro.
export interface SwitcherApp { key: string; name: string; icon?: string | null }
export interface SwitcherCard { id: string; kind: "app" | "steam"; name: string; icon?: string | null; current: boolean }

/** Tarjetas: la app de delante primero (marcada), luego las demás abiertas y al final «Steam». Con Steam delante (`front` null) la tarjeta de Steam es la actual y va primera. */
export function buildCards(apps: SwitcherApp[], front: string | null): SwitcherCard[] {
  const cards: SwitcherCard[] = apps.map((a) => ({ id: a.key, kind: "app", name: a.name || a.key, icon: a.icon ?? null, current: a.key === front }));
  const steam: SwitcherCard = { id: "steam", kind: "steam", name: "Steam", current: front === null };
  const cur = cards.filter((c) => c.current);
  const rest = cards.filter((c) => !c.current);
  return front === null ? [steam, ...rest] : [...cur, ...rest, steam];
}

/** Índice de la tarjeta donde empieza el foco del mando: la primera que NO es la actual (lo normal es querer cambiar). */
export function initialFocus(cards: SwitcherCard[]): number {
  const i = cards.findIndex((c) => !c.current);
  return i < 0 ? 0 : i;
}
