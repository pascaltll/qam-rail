// Steam no da de baja el árbol de navegación de nuestra ventana al cerrarla: quedaba uno por apertura, con sus ~228 elementos
// retenidos (visto 14-12-2026: 81 acumulados). Aquí se retiran los que son nuestros y ya no están en pantalla.

type Root = Element & { isConnected: boolean };
export type NavTree = { m_Root?: { m_element?: Root; m_Element?: Root }; m_context?: { UnregisterGamepadNavigationTree?: (t: unknown) => void } };

/** Puro (probado): solo los desconectados que pintan nuestro panel. */
export function deadPanelTrees(trees: NavTree[]): NavTree[] {
  return trees.filter((t) => {
    const e = t.m_Root?.m_element ?? t.m_Root?.m_Element;
    return !!e && !e.isConnected && (e.matches("[data-qrail-root]") || !!e.querySelector("[data-qrail-root]"));
  });
}

export function dropDeadPanelTrees(): number {
  let n = 0;
  try {
    const all = (globalThis as unknown as { DFL?: { getGamepadNavigationTrees?: () => NavTree[] } }).DFL?.getGamepadNavigationTrees?.() ?? [];
    // Copia: dar de baja cambia la lista de Steam.
    for (const t of deadPanelTrees([...all])) {
      if (!t.m_context?.UnregisterGamepadNavigationTree) continue;
      t.m_context.UnregisterGamepadNavigationTree(t);
      n++;
    }
  } catch { /* otra versión de Steam: se queda como estaba */ }
  return n;
}
