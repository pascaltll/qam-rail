// Abrir una app de escritorio desde el panel (sin la mesa) con la misma animación: se cierra el panel, sube la hoja y se quita cuando la app tiene ventana.
import { fxStyle } from "./fx";
import { openDesktopApp, runningCached } from "./qamDesktop";
import { openSwitcher } from "./switcher";

export interface LaunchApp { key: string; name: string; icon?: string | null; warn?: string | null }
const PANEL_OUT_MS = 350;   // lo que tarda el panel en irse: dos páginas a la vez se pelean por el overlay

/** ¿Hace falta la hoja? Si ya estaba abierta sale al momento; sin animaciones solo se usa para un aviso. */
export const needsSheet = (a: LaunchApp, running: string[], fx: string): boolean => !running.includes(a.key) && (!!a.warn || fx !== "no");

export async function openFromPanel(a: LaunchApp, notify: (t: string) => void, after?: () => void): Promise<boolean> {
  const fail = (e?: string) => notify(`No se pudo abrir ${a.name}: ${e ?? "?"}`);
  if (!after || !needsSheet(a, runningCached(), fxStyle())) {
    const r = await openDesktopApp(a.key, a.name);
    if (r.ok) after?.(); else fail(r.error);
    return r.ok;
  }
  const run = a.warn ? undefined : openDesktopApp(a.key, a.name);   // se va abriendo mientras se cierra el panel
  after();
  window.setTimeout(() => { if (!openSwitcher({ kind: "abrir", key: a.key, name: a.name, icon: a.icon ?? null, warn: a.warn ?? null, run })) void (run ?? openDesktopApp(a.key, a.name)).then((r) => { if (!r.ok) fail(r.error); }); }, PANEL_OUT_MS);
  return true;
}
