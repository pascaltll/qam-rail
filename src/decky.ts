// Plugins cargados por Decky: se lee su contenido (ReactNode) para alojarlo en nuestra columna. No se copia codigo de nadie.
import type { ReactNode } from "react";

interface Loaded { name?: string; content?: ReactNode; titleView?: ReactNode; icon?: ReactNode }
interface DeckyHost {
  DeckyPluginLoader?: { deckyState?: { publicState?: () => { plugins?: Loaded[]; hiddenPlugins?: string[] }; setActivePlugin?: (n: string) => void } };
}
const OWN = new Set(["QAM Rail", "QAM Rail Friends"]);

export interface HostedPlugin { name: string; content: ReactNode; titleView?: ReactNode; icon?: ReactNode }

/** dev.185: los plugins que el usuario ocultó en Ajustes de Decky › Plugins tampoco salen en nuestro cajón (pura; probada). */
export const notHidden = <T extends { name?: string }>(list: T[], hidden: readonly string[] | undefined): T[] => {
  const h = new Set(Array.isArray(hidden) ? hidden : []);
  return list.filter((p) => !h.has(String(p?.name ?? "")));
};

/** Plugins que se pueden alojar. Sin `includeHidden` (cajón, lista) se quitan los ocultos en Decky; abrir uno por nombre
 * (anclado al riel) sigue funcionando aunque esté oculto. */
export function hostablePlugins(includeHidden = false): HostedPlugin[] {
  try {
    const pub = (window as unknown as DeckyHost).DeckyPluginLoader?.deckyState?.publicState?.();
    const list = includeHidden ? (pub?.plugins ?? []) : notHidden(pub?.plugins ?? [], pub?.hiddenPlugins);
    return list
      .filter((p): p is Loaded & { name: string } => typeof p?.name === "string" && !OWN.has(p.name) && p.content != null)
      .map((p) => ({ name: p.name, content: p.content as ReactNode, titleView: p.titleView, icon: p.icon }));
  } catch { return []; }
}

export const findPlugin = (name: string): HostedPlugin | null => hostablePlugins(true).find((p) => p.name === name) ?? null;

// ---- Decky: tienda, ajustes y actualizaciones ----
// [H] rutas de Decky Loader: /decky/store y /decky/settings (con subpaginas /plugins y /general).
export const DECKY_ROUTES = { store: "/decky/store", settings: "/decky/settings", plugins: "/decky/settings/plugins", general: "/decky/settings/general" } as const;

