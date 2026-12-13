import { describe, expect, it, vi } from "vitest";

import { PANEL_ACTIVE, gameSync, routeTdp, toRaw, type ServiceReply } from "../src/tdpSource";
import { buildView } from "../src/tdpModel";

const panel = () => ({
  state: vi.fn(async () => ({ supported: true, watts: 12, limits: { min: 7, max: 25 } })),
  presets: vi.fn(async () => ({})), draw: vi.fn(async () => ({ watts: 9 })),
  setWatts: vi.fn(async () => ({ ok: true })), applyPreset: vi.fn(async () => ({ ok: true })),
  resetTelemetry: vi.fn(async () => null), follow: vi.fn(async () => ({})),
});
const up: ServiceReply = { available: true, ok: true, supported: true, min: 7, max: 25, watts: 15, applied_w: 15, draw_w: 6.5, presets: { quiet: 10, balanced: 15, turbo: 25 } };

describe("routeTdp", () => {
  it("sin servicio, todo va a Panel de Control", async () => {
    const p = panel(), r = routeTdp(p as never, async () => ({ available: false }));
    await r.state(); await r.setWatts(10, "global", null, null);
    expect(p.setWatts).toHaveBeenCalledWith(10, "global", null, null);
  });
  it("con servicio, escribe el servicio y avisa si Panel sigue activo", async () => {
    const p = panel(), s = vi.fn(async (_op: string, _w?: number) => up), r = routeTdp(p as never, s);
    const v = buildView(await r.state(), await r.presets(), null);
    expect([v.status, v.watts, v.min, v.max, v.scope]).toEqual(["ok", 15, 7, 25, "global"]);
    expect(v.presets.map((x) => x.watts)).toEqual([10, 15, 25]);
    await Promise.resolve();
    expect(buildView(await r.state(), null, null).hint).toBe(PANEL_ACTIVE);
    await r.setWatts(18.4, "global", null, null);
    expect(s).toHaveBeenCalledWith("set", 18, null);
    expect(p.setWatts).not.toHaveBeenCalled();
    expect((await r.draw()).watts).toBe(6.5);
  });
});

describe("subidas temporales", () => {
  it("las anuncia solo si el servicio las admite", () => {
    expect(toRaw(up, false).temporary_boost).toBe(false);
    expect(toRaw({ ...up, boosts: true }, false).temporary_boost).toBe(true);
  });
});

describe("perfiles por juego", () => {
  const game: ServiceReply = { ...up, profiles: true, game: "123", follows_global: false, global_watts: 12, watts: 20 };
  it("la barra en un juego escribe su perfil, y «como en Steam» lo olvida", async () => {
    const s = vi.fn(async (_op: string, _w?: number, _g?: string | null) => game);
    const r = routeTdp(panel() as never, s, () => "123");
    const v = buildView(await r.state(), null, { key: "123", liveAppid: 123, name: "J" });
    expect([v.scope, v.watts, v.followsGlobal]).toEqual(["game", 20, false]);
    await r.setWatts(18, "game", "123", null);
    expect(s).toHaveBeenCalledWith("set", 18, "123");
    await r.follow(true, "123", null);
    expect(s).toHaveBeenCalledWith("forget", undefined, "123");
  });
  it("avisa del juego al cambiar y cada 30 s", () => {
    const s = vi.fn(async () => up), sync = gameSync(s);
    sync("1", 0); sync("1", 2000); sync(null, 4000); sync(null, 40_000);
    expect(s.mock.calls.length).toBe(3);
  });
});
