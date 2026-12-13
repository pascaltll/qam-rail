// Impulso del menú con el servicio propio: subida temporal que se renueva y se quita, sin escribir un valor normal.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const setWatts = vi.hoisted(() => vi.fn());
vi.mock("../src/panelBridge", () => ({
  rpc: { state: vi.fn(async () => ({ watts: 8, applied_w: 8, temporary_boost: true })), setWatts },
  callPanel: vi.fn(async () => null),
}));
vi.mock("../src/powerTiers", () => ({ tiers: () => ({ ecoW: 8, fluidW: 9 }) }));
vi.mock("../src/tdpControl", () => ({ lowPower: () => false }));
vi.mock("../src/crumbs", () => ({ crumb: () => {} }));

import { menuClosed, menuOpened, RENEW_MS, userChangedPower } from "../src/menuEfficiency";
import { setServiceCall } from "../src/tdpSource";
import { resetTickerForTest } from "../src/ticker";

const service = vi.fn(async (_op: string, _watts?: number) => ({ available: true, ok: true }));

describe("impulso del menú", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    const store = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
    setServiceCall(service);
    service.mockClear();
  });
  afterEach(() => { resetTickerForTest(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("sube, renueva mientras está abierto y quita al cerrar", async () => {
    await menuOpened();
    await vi.advanceTimersByTimeAsync(RENEW_MS + 500);
    expect(service.mock.calls.map((c) => [c[0], c[1]])).toEqual([["boost", 9], ["boost", 9]]);
    menuClosed();
    await vi.advanceTimersByTimeAsync(RENEW_MS * 2);
    expect(service.mock.calls[service.mock.calls.length - 1]?.[1]).toBeUndefined();
    expect(service).toHaveBeenCalledTimes(3);
    expect(setWatts).not.toHaveBeenCalled();
  });

  it("si mueves la barra, deja de renovarla", async () => {
    await menuOpened();
    userChangedPower();
    await vi.advanceTimersByTimeAsync(RENEW_MS * 2);
    expect(service).toHaveBeenCalledTimes(1);
    menuClosed();
  });
});
