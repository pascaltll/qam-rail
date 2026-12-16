// Avisos de Steam (la bandeja de notificaciones del QAM). [H] NotificationStore segun tipos de @decky/ui:
// m_rgNotificationTray (grupos por tipo, cada uno con sus avisos), m_nUnviewedNotifications, MarkNotificationRead(id)
// y m_cbkNotificationTray (aviso de cambios). Titulo, texto e icono son elementos de React de Steam: se pintan tal cual.
import type { ReactNode } from "react";

export interface Notice {
  id: number | null;
  type: number;
  group: string;
  title: ReactNode;
  body: ReactNode;
  logo: ReactNode;
  at: number;        // segundos (rtCreated); 0 si no se sabe
  isNew: boolean;
  onClick: (() => void) | null;
}

type Any = Record<string, unknown>;
const store = () => (window as unknown as { NotificationStore?: Any }).NotificationStore;

// Tipos (EClientNotificationType) → grupo en español.
const GROUP: Record<number, string> = {
  1: "Descargas", 2: "Amigos", 3: "Amigos", 4: "Amigos", 5: "Logros", 6: "Batería", 7: "Sistema", 8: "Mensajes", 9: "Mensajes",
  10: "Amigos", 11: "Familia", 12: "Familia", 13: "Familia", 14: "Capturas", 15: "Nube", 16: "Nube", 17: "Llamadas", 19: "Regalos",
  20: "Objetos", 22: "Sistema", 23: "Batería", 27: "Comentarios", 28: "Deseados", 29: "Intercambios", 31: "General", 37: "Ofertas",
  38: "Temporizador", 41: "Remote Play", 42: "Remote Play", 43: "Remote Play", 44: "Familia", 45: "Familia", 46: "Familia", 47: "Familia",
};
export const groupOf = (type: number) => GROUP[type] ?? "Otros";

// Icono de línea según el tipo (trazos en una caja de 24×24).
const BELL = "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4";
const ICONS: Array<[number[], string]> = [
  [[1], "M12 4v11M7 11l5 5 5-5M5 20h14"],                                                        // descarga
  [[2, 3, 4, 10], "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-6 8-6s7 2 8 6"],                // amigos
  [[5], "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5c0 3 1 4 3 4M16 6h3c0 3-1 4-3 4M12 13v4M8 20h8"],          // logro
  [[6, 23], "M4 8h14v8H4zM21 11v2M7 11v2"],                                                        // batería
  [[8, 9], "M4 5h16v11H10l-5 4v-4H4z"],                                                            // mensaje
  [[14], "M4 8h4l2-3h4l2 3h4v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],                          // captura
  [[15, 16], "M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10 1 3.5 3.5 0 0 1 0 7z"],                            // nube
  [[19], "M4 10h16v10H4zM4 10V8h16v2M12 8v12M12 8c-4 0-5-5-2-4 1 0 2 2 2 4 0-2 1-4 2-4 3-1 2 4-2 4z"], // regalo
  [[28, 37], "M12 20C5 15 3 11 4 8c1.5-3.5 6-3.5 8 0 2-3.5 6.5-3.5 8 0 1 3-1 7-8 12z"],          // deseados y ofertas
  [[7, 22], "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2"], // sistema
];
/** Puro (probado). */
export const iconOf = (type: number): string => ICONS.find(([t]) => t.includes(type))?.[1] ?? BELL;
/** Cuando Steam no da título: decir qué es, sin repetir el nombre del grupo. */
export const fallbackTitle = (type: number): string =>
  ({ 1: "Descarga terminada", 5: "Logro desbloqueado", 14: "Captura guardada", 19: "Te han hecho un regalo", 28: "Novedad en tus deseados", 37: "Hay una oferta" } as Record<number, string>)[type] ?? "Aviso de Steam";

/** Lista plana, lo mas reciente primero. Pura sobre los datos de la bandeja (probada). */
export function flatten(tray: unknown): Notice[] {
  const out: Notice[] = [];
  if (!Array.isArray(tray)) return out;
  for (const t of tray as Any[]) {
    const list = Array.isArray(t?.notifications) ? (t.notifications as Any[]) : [];
    for (const n of list) {
      const data = (n.data as Any | undefined) ?? {};
      const type = Number(n.eType ?? t.eType ?? 0) || 0;
      out.push({
        id: typeof n.notificationID === "number" ? n.notificationID : null,
        type, group: groupOf(type),
        title: (data.title as ReactNode) ?? null,
        body: (data.body as ReactNode) ?? null,
        logo: (data.logo as ReactNode) ?? null,
        at: Number(n.rtCreated ?? 0) || 0,
        isNew: n.bNewIndicator === true,
        onClick: typeof data.onClick === "function" ? (data.onClick as () => void) : null,
      });
    }
  }
  return out.sort((a, b) => b.at - a.at);
}

export function readNotices(): Notice[] {
  try { return flatten(store()?.m_rgNotificationTray); } catch { return []; }
}
export function unviewed(): number {
  try {
    const n = Number(store()?.m_nUnviewedNotifications ?? 0);
    return Number.isFinite(n) ? n : 0;
  } catch { return 0; }
}
export function markRead(id: number | null): void {
  if (id === null) return;
  try { (store()?.MarkNotificationRead as ((i: number) => void) | undefined)?.call(store(), id); } catch { /* nada */ }
}

/** Aviso inmediato cuando cambia la bandeja. */
export function onTrayChange(cb: () => void): () => void {
  try {
    const cbk = store()?.m_cbkNotificationTray as { Register?: (f: () => void) => { Unregister?: () => void } } | undefined;
    const h = cbk?.Register?.(cb);
    return () => { try { h?.Unregister?.(); } catch { /* nada */ } };
  } catch { return () => {}; }
}

export function ago(at: number, now = Date.now() / 1000): string {
  if (!at) return "";
  const d = Math.max(0, now - at);
  if (d < 60) return "ahora";
  if (d < 3600) return `hace ${Math.round(d / 60)} min`;
  if (d < 86400) return `hace ${Math.round(d / 3600)} h`;
  return `hace ${Math.round(d / 86400)} d`;
}

/** Al abrir los avisos: Steam pone a cero el contador de no vistos (como su pestaña). */
export function viewed(): void { try { (store()?.Viewed as (() => void) | undefined)?.call(store()); } catch { /* nada */ } }
/** Quitar un aviso de la bandeja (o todos). */
export function dismiss(id: number | null): boolean {
  try {
    const f = store()?.RemoveFromTrayWhere as ((cb: (t: Any) => boolean) => void) | undefined;
    if (!f) return false;
    f.call(store(), (t) => (id === null ? true : t?.notificationID === id));
    return true;
  } catch { return false; }
}
