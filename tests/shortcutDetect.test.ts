// dev.187: «Añadir a Steam» debe ver los accesos no-Steam (no están en la colección de juegos locales).
import { describe, expect, it, vi } from "vitest";

vi.mock("@decky/api", () => ({ callable: () => vi.fn() }));
vi.mock("@decky/ui", () => ({ findModuleExport: () => undefined, getGamepadNavigationTrees: () => [] }));

import { knownShortcuts, steamShortcutFor } from "../src/qamApps";

const T = 1073741824;
const host = {
  appStore: { GetAppOverviewByAppID: (id: number) => (id === 30 ? { appid: 30, display_name: "MiniTube Dev", app_type: T } : null) },
  collectionStore: { allAppsCollection: { allApps: [{ appid: 30, display_name: "MiniTube Dev", app_type: T }, { appid: 12100, display_name: "GTA III", app_type: 1 }] } },
};

describe("knownShortcuts", () => {
  it("encuentra el acceso guardado y los no-Steam por nombre", () => {
    expect(steamShortcutFor({ name: "X", steam_appid: 30 }, knownShortcuts(host, 30))).toBe(30);
    expect(steamShortcutFor({ name: "minitube dev", steam_appid: null }, knownShortcuts(host, null))).toBe(30);
  });
  it("si el acceso se borró, no lo da por existente", () => {
    expect(steamShortcutFor({ name: "Otra", steam_appid: 99 }, knownShortcuts(host, 99))).toBeNull();
  });
  it("no confunde juegos de Steam con accesos", () => {
    expect(knownShortcuts(host, null).some((s) => s.appid === 12100)).toBe(false);
  });
});
