// Caracterización de «Añadir a Steam»: crea el atajo, le pone nombre, icono y arte, y guarda el appid.
import { afterEach, describe, expect, it, vi } from "vitest";
const calls: Array<[string, unknown[]]> = [];
vi.mock("@decky/api", () => ({
  callable: (name: string) => async (...a: unknown[]) => {
    calls.push([name, a]);
    return name === "apps_art" ? { capsule: { b64: "C", type: "png", path: "/c.png" }, header: { b64: "H", type: "jpg", path: "/h.jpg" }, icon: { b64: "I", type: "png", path: "/i.png" }, raro: { b64: "R", type: "png", path: "/r.png" } } : true;
  },
  addEventListener: vi.fn(), removeEventListener: vi.fn(),
}));
import { addToSteam, type QamApp } from "../src/qamApps";

const app = { id: "x", name: "Mi App", path: "/h/x", launch: "bin/x", launch_options: "-f" } as unknown as QamApp;
afterEach(() => { delete (window as unknown as { SteamClient?: unknown }).SteamClient; calls.length = 0; });
const install = (apps: unknown) => { (window as unknown as { SteamClient: unknown }).SteamClient = { Apps: apps }; };

describe("añadir a Steam", () => {
  it("crea el atajo con nombre, icono, arte y guarda el appid", async () => {
    const s = { AddShortcut: vi.fn(async () => 42), SetShortcutName: vi.fn(), SetShortcutIcon: vi.fn(), SetCustomArtworkForApp: vi.fn(async () => {}) };
    install(s);
    expect(await addToSteam(app)).toEqual({ appid: 42, art: 3 });
    expect(s.AddShortcut).toHaveBeenCalledWith("Mi App", "/h/x/bin/x", "/h/x", "-f");
    expect(s.SetShortcutName).toHaveBeenCalledWith(42, "Mi App");
    expect(s.SetShortcutIcon).toHaveBeenCalledWith(42, "/i.png");
    expect(s.SetCustomArtworkForApp.mock.calls).toEqual([[42, "C", "png", 0], [42, "H", "jpg", 3]]);
    expect(calls[calls.length - 1]).toEqual(["apps_set_appid", ["x", 42]]);
  });
  it("sin Steam o si falla al crear, lo dice y no guarda nada", async () => {
    expect((await addToSteam(app)).error).toBe("Steam no permite crear atajos desde aquí");
    install({ AddShortcut: vi.fn(async () => { throw new Error("no"); }) });
    expect(await addToSteam(app)).toEqual({ appid: null, art: 0, error: "Error: no" });
    expect(calls).toHaveLength(0);
  });
});
