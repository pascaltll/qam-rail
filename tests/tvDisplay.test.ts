// La tele del 30-nov: 1920x1080 (igual que la pantalla del equipo), 60 Hz y sin VRR, con los límites que dio Steam.
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@decky/api", () => ({ callable: () => () => Promise.resolve(null) }));
vi.mock("@decky/ui", () => ({ findModuleExport: () => undefined }));
import { setDisplay } from "../src/display";
import { diff, load, save } from "../src/displayProfiles";
import { situationOf } from "../src/situation";
import { readPerf, setClientSettingsReader, type PerfStore } from "../src/steamPerf";

const ally = () => ({
  msgLimits: {
    disable_refresh_rate_management: true, is_vrr_supported: true, fps_limit_options: [30, 60, 120, 0], fps_limit_options_external: [15, 30, 60, 0],
    display_refresh_manual_hz_min: 40, display_refresh_manual_hz_max: 120, display_external_refresh_manual_hz_min: 40, display_external_refresh_manual_hz_max: 60,
  },
  msgSettingsPerApp: { is_vrr_enabled: true, fps_limit: 60, fps_limit_external: 60 },
  SetVRREnabled: () => undefined,
}) as unknown as PerfStore;
const client = () => {
  const v: Record<string, number | boolean> = { gamescope_disable_framelimit: false, gamescope_app_target_framerate: 60 };
  setClientSettingsReader(() => ({ GetClientSetting: (n: string) => [v[n], () => undefined] }));
};
const TV = { external: true, internal: false, vrrCapable: false };

afterEach(() => { setDisplay(); setClientSettingsReader(null); window.localStorage.clear(); });

describe("con la imagen en la TV", () => {
  it("se sabe que es TV aunque mida 1920", () => {
    expect(situationOf(false, 1920, true, "medio", true).tv).toBe(true);
    expect(situationOf(false, 1920, true).tv).toBe(false);
  });
  it("no ofrece FPS que la TV no admite ni VRR", () => {
    client(); setDisplay(TV);
    const v = readPerf(ally())!;
    expect(v.fps?.options.map((o) => o.value)).toEqual([15, 30, 60, 0]);
    expect(v.vrr).toBeNull();
  });
  it("en la pantalla del equipo todo sigue como antes", () => {
    client();
    const v = readPerf(ally())!;
    expect(v.fps?.options.map((o) => o.value)).toEqual([30, 40, 45, 50, 60, 90, 120, 0]);
    expect(v.vrr).toEqual({ on: true });
  });
  it("sin saber si la TV admite VRR, no se esconde", () => {
    client(); setDisplay({ ...TV, vrrCapable: null });
    expect(readPerf(ally())!.vrr).toEqual({ on: true });
  });
  it("un perfil de 90 FPS no se escribe en la TV, y la TV guarda los suyos", () => {
    client();
    save({ games: { x: { fps: 90 } } });
    setDisplay(TV);
    expect(diff(readPerf(ally()), { fps: 90 })).toEqual([]);
    expect(diff(readPerf(ally()), { fps: 30 })).toEqual([["fps", 30]]);
    expect(load().games).toEqual({});
    save({ games: { x: { fps: 30 } } });
    setDisplay();
    expect(load().games.x.fps).toBe(90);
  });
});
