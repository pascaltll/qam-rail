import { describe, expect, it, vi } from "vitest";

vi.mock("@decky/ui", () => ({ Router: { WindowStore: {} } }));

// Como en Steam: los métodos viven en la clase y OpenQuickAccessMenu es además una propiedad bloqueada de la instancia.
function steamStore() {
  const calls: number[] = [];
  class Store {
    OpenSideMenu(menu: number) { calls.push(menu); }
    ToggleSideMenu(menu: number) { calls.push(menu); }
  }
  const ms = new Store();
  Object.defineProperty(ms, "OpenQuickAccessMenu", { value: () => ms.OpenSideMenu(2), writable: false, configurable: false });
  (globalThis as Record<string, unknown>).window = { SteamUIStore: { GetFocusedWindowInstance: () => ({ MenuStore: ms }) } };
  return { ms: ms as unknown as Record<string, (...a: number[]) => void>, calls, proto: Store.prototype as unknown as Record<string, unknown> };
}

describe("enganche del QAM al recargar el plugin", () => {
  it("al descargarse devuelve las funciones de Steam aunque una esté bloqueada", async () => {
    const { patchMenus } = await import("../src/menuPatch");
    const { ms, proto } = steamStore();
    patchMenus(() => {}, () => false, () => {}).dispose();
    expect(ms.OpenSideMenu).toBe(proto.OpenSideMenu);
    expect(ms.ToggleSideMenu).toBe(proto.ToggleSideMenu);
  });

  it("una carga nueva no se apila sobre las que quedaron de antes", async () => {
    const { patchMenus } = await import("../src/menuPatch");
    const { ms, calls } = steamStore();
    // Sin marca, como las que dejaban las versiones anteriores; nunca deja pasar.
    const SIDE_MENU_QAM = 2;
    const viejo = ms.OpenSideMenu;
    ms.OpenSideMenu = function (menu: number) { if (menu === SIDE_MENU_QAM) return; viejo.call(this, menu); };
    patchMenus(() => {}, () => true, () => {});   // queda puesta, como tras una recarga fallida
    patchMenus(() => {}, () => true, () => {}).dispose();
    ms.OpenSideMenu(2);
    expect(calls).toEqual([2]);
  });
});
