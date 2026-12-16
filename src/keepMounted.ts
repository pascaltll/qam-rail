// Panel siempre montado (experimento, apagado por defecto: localStorage «qam-rail:keep-mounted» = «on»).
// Cómo se consiguió y qué se midió: docs/panel-montado.md. En vez de destruir la ventana modal al cerrar, se ESCONDE:
//  1. visibility: hidden en la capa de la ventana (conserva el tamaño; así el vigilante de panel fantasma no salta);
//  2. se desactiva su árbol de navegación (el mando no entra) y se activa el de la pantalla principal;
//  3. se retira su petición de composición (`GamepadModalPosition`), que es lo que hace que gamescope dibuje Steam
//     y le dé el foco en vez de al juego.
// Todo lo que toca Steam entra por `MountEnv`: si falta algo (una actualización de Steam lo puede cambiar) no se
// esconde y el que llama cierra como siempre.

export const COMPOSITION_REASON = "GamepadModalPosition";
export const COMPOSITION_LEVEL = 2;

interface Tree { SetIsEnabled(on: boolean): void; Activate(): void; Deactivate(): void; m_Root?: { BTakeFocus?: (n: number) => void } }
interface Comp {
  AddMinimumCompositionStateRequest(level: number, reason: string): void;
  ChangeMinimumCompositionStateRequest(level: number, from: unknown, reason: string): void;
}
export interface MountEnv {
  comp: Comp;
  main: Tree;
  panel: Tree;
  layer: { style: { visibility: string } };
}

export const keepMountedOn = (): boolean => { try { return window.localStorage?.getItem("qam-rail:keep-mounted") === "on"; } catch { return false; } };

/** Puro (probado): ¿tiene el entorno todo lo que hace falta para esconder sin dejar el panel a medias? */
export function usable(env: Partial<MountEnv> | null | undefined): env is MountEnv {
  return !!env?.comp?.AddMinimumCompositionStateRequest && !!env.comp.ChangeMinimumCompositionStateRequest
    && !!env.main?.Activate && !!env.panel?.SetIsEnabled && !!env.panel.Activate && !!env.panel.Deactivate && !!env.layer?.style;
}

export interface Mounted {
  readonly hidden: boolean;
  hide(): boolean;
  show(): boolean;
  /** Antes de cualquier cierre real del modal: devuelve la petición de composición, o la cuenta quedaría en -1. */
  restoreRequest(): void;
  /** Tras despertar de una suspensión Steam reactiva el árbol de la ventana escondida: se vuelve a desactivar. */
  reapply(): void;
}

export function createMounted(env: MountEnv, log: (m: string) => void = () => undefined): Mounted {
  let hidden = false;
  const guard = (what: string, f: () => void): boolean => {
    try { f(); return true; } catch (e) { log(`panel montado: ${what} falló: ${String(e)}`); return false; }
  };
  const muteInput = () => {
    env.panel.SetIsEnabled(false);
    env.panel.Deactivate();
    env.main.Activate();
  };
  return {
    get hidden() { return hidden; },
    hide() {
      if (hidden) return true;
      const ok = guard("esconder", () => {
        env.layer.style.visibility = "hidden";
        muteInput();
        env.comp.ChangeMinimumCompositionStateRequest(COMPOSITION_LEVEL, null, COMPOSITION_REASON);
      });
      if (!ok) { guard("deshacer", () => { env.layer.style.visibility = ""; env.panel.SetIsEnabled(true); }); return false; }
      hidden = true;
      return true;
    },
    show() {
      if (!hidden) return true;
      const ok = guard("mostrar", () => {
        env.layer.style.visibility = "";
        env.comp.AddMinimumCompositionStateRequest(COMPOSITION_LEVEL, COMPOSITION_REASON);
        env.panel.SetIsEnabled(true);
        env.panel.Activate();
        env.panel.m_Root?.BTakeFocus?.(3);
      });
      if (ok) hidden = false;
      return ok;
    },
    restoreRequest() {
      if (!hidden) return;
      // Steam reutiliza la capa para las ventanas siguientes: si se queda invisible, el próximo panel (o cualquier diálogo) no se ve.
      guard("destapar la capa", () => { env.layer.style.visibility = ""; });
      guard("devolver la petición", () => env.comp.AddMinimumCompositionStateRequest(COMPOSITION_LEVEL, COMPOSITION_REASON));
      hidden = false;
    },
    reapply() {
      if (hidden) guard("volver a desactivar", muteInput);
    },
  };
}

type Obj = Record<string, unknown>;
const g = globalThis as unknown as { DFL?: { getGamepadNavigationTrees?: () => Array<Obj & { id?: unknown; m_ID?: unknown; m_Root?: { m_element?: Element } }> } };

/** Busca los objetos de Steam. `win` es la ventana principal (Router.WindowStore.GamepadUIMainWindowInstance). null si algo falta. */
export function findEnv(win: Obj | null | undefined): MountEnv | null {
  try {
    const comp = win?.CompositionStateStore as Comp | undefined;
    const trees = g.DFL?.getGamepadNavigationTrees?.() ?? [];
    const main = trees.find((t) => String(t.id ?? t.m_ID) === "GamepadUI_Full_Root");
    const panelEl = (main?.m_Root?.m_element?.ownerDocument ?? document).querySelector("[data-qrail-root]");
    const panel = panelEl ? trees.find((t) => t !== main && t.m_Root?.m_element?.contains(panelEl)) : undefined;
    const layer = panelEl?.closest(".ModalOverlayContent")?.parentElement as HTMLElement | null | undefined;
    const env = { comp, main, panel, layer } as unknown as Partial<MountEnv>;
    return usable(env) ? env : null;
  } catch { return null; }
}
