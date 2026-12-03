// Enlace con apps: reutiliza el atajo que ya hay o crea uno, y lanza por su gameid.
import { describe, expect, it, vi } from "vitest";
vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => true), addEventListener: vi.fn(), removeEventListener: vi.fn() }));
vi.mock("../src/apps", async (orig) => ({ ...(await orig<typeof import("../src/apps")>()), readApps: (h: { list?: unknown[] }) => h.list ?? [] }));
import { existingShortcut, runShortcut, shortcutGameId, type LinkGame } from "../src/link";

const game: LinkGame = { key: "forgeinator:x", name: "Juego", exe: "/h/j.sh", start_dir: "/h", launch_options: "", appid: null, run_delay_ms: 0, art: { portrait: { b64: "AA", type: "png", path: "/h/p.png" } } };
const steam = () => ({ AddShortcut: vi.fn(async () => 3000000000), SetShortcutName: vi.fn(), SetCustomArtworkForApp: vi.fn(async () => {}), RunGame: vi.fn() });

describe("enlace con apps", () => {
  it("calcula el gameid de un acceso no-Steam", () => {
    expect(shortcutGameId(1)).toBe("4328521728");
    expect(shortcutGameId(3000000000)).toBe(((3000000000n << 32n) | 0x02000000n).toString());
  });
  it("encuentra el atajo por appid o nombre y no confunde juegos de Steam", () => {
    const list = [{ appid: 5, name: "juego", isShortcut: false }, { appid: 6, name: "JUEGO", isShortcut: true }];
    expect(existingShortcut({ appid: 5, name: "Juego" }, list)).toBe(6);
    expect(existingShortcut({ appid: null, name: "Otro" }, list)).toBeNull();
  });
  it("crea el atajo con su arte y lo lanza", async () => {
    const s = steam(), later = vi.fn((fn: () => void) => fn());
    const r = await runShortcut(game, { SteamClient: { Apps: s } }, later);
    expect(r).toEqual({ ok: true, appid: 3000000000, created: true, launched: true });
    expect(s.SetCustomArtworkForApp).toHaveBeenCalledWith(3000000000, "AA", "png", 0);
    expect(s.RunGame).toHaveBeenCalledWith(shortcutGameId(3000000000), "", -1, 100);
    expect(later.mock.calls[0]).toHaveLength(2);
  });
  it("«añadir» no lanza y refresca el arte de uno que ya existe", async () => {
    const s = steam();
    const r = await runShortcut({ ...game, run: false }, { SteamClient: { Apps: s }, list: [{ appid: 9, name: "Juego", isShortcut: true }] }, (fn) => fn());
    expect(r).toEqual({ ok: true, appid: 9, created: false, launched: false });
    expect(s.RunGame).not.toHaveBeenCalled();
    expect(s.SetCustomArtworkForApp).toHaveBeenCalledWith(9, "AA", "png", 0);
  });
  it("encuentra el atajo en appStore aunque la colección de juegos locales no lo traiga (no duplica)", async () => {
    const s = steam();
    const host = { SteamClient: { Apps: s }, list: [{ appid: 7, name: "Otro", isShortcut: false }],
      appStore: { allApps: [{ appid: 4088799596, app_type: 1073741824, display_name: "Juego" }] } };
    const r = await runShortcut({ ...game, appid: 4088799596, run: false }, host, (fn) => fn());
    expect(r).toMatchObject({ ok: true, appid: 4088799596, created: false });
    expect(s.AddShortcut).not.toHaveBeenCalled();
  });
  it("si ya existe no crea otro; sin Steam lo dice", async () => {
    const s = steam();
    const r = await runShortcut(game, { SteamClient: { Apps: s }, list: [{ appid: 9, name: "Juego", isShortcut: true }] }, (fn) => fn());
    expect(r.created).toBe(false);
    expect(s.AddShortcut).not.toHaveBeenCalled();
    expect((await runShortcut(game, {})).error).toBe("steam");
  });
});
