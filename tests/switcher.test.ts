import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
const nav = vi.hoisted(() => ({ Navigate: vi.fn(), NavigateBack: vi.fn() }));
vi.mock("@decky/ui", () => ({ Navigation: nav }));
const ov = vi.hoisted(() => vi.fn(async (_on?: boolean, _why?: string) => ({ ok: true })));
vi.mock("../src/qamDesktop", () => ({ desktopOverlay: (on: boolean, why?: string) => ov(on, why) }));
import { SWITCHER_ROUTE, closeSwitcher, isSwitcherOpen, openSwitcher, switcherPageReady, toggleSwitcher } from "../src/switcher";

const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

describe("cambiador de apps: ruta y overlay", () => {
  beforeEach(() => { vi.useFakeTimers(); nav.Navigate.mockReset(); nav.NavigateBack.mockReset(); ov.mockClear(); });
  afterEach(async () => { closeSwitcher(); await flush(); vi.advanceTimersByTime(1000); vi.useRealTimers(); });
  it("abre la ruta y el overlay NO sube todavía", () => {
    expect(openSwitcher()).toBe(true);
    expect(nav.Navigate).toHaveBeenCalledWith(SWITCHER_ROUTE);
    expect(ov).not.toHaveBeenCalled();
    expect(isSwitcherOpen()).toBe(true);
  });
  it("la página lo sube una sola vez, con el motivo «cambiador»", () => {
    openSwitcher(); switcherPageReady(); switcherPageReady();
    expect(ov).toHaveBeenCalledTimes(1);
    expect(ov).toHaveBeenCalledWith(true, "cambiador");
  });
  it("respaldo a los 2 s si la página no llega", () => {
    openSwitcher();
    vi.advanceTimersByTime(1999); expect(ov).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2); expect(ov).toHaveBeenCalledWith(true, "cambiador");
  });
  it("cerrar: baja el overlay y después vuelve atrás, una vez", async () => {
    openSwitcher(); switcherPageReady(); ov.mockClear();
    closeSwitcher(); await flush();
    expect(ov).toHaveBeenCalledWith(false, "cambiador");
    expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(500);
    expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
    expect(isSwitcherOpen()).toBe(false);
  });
  it("alternar: abre, y a los 700 ms o más cierra; antes ignora la repetición", () => {
    expect(toggleSwitcher(10_000)).toBe(true);
    expect(toggleSwitcher(10_300)).toBe(false);
    expect(isSwitcherOpen()).toBe(true);
    expect(toggleSwitcher(11_000)).toBe(true);
    expect(isSwitcherOpen()).toBe(false);
  });
  it("si Steam rechaza navegar no queda «abierto»", () => {
    nav.Navigate.mockImplementationOnce(() => { throw new Error("x"); });
    expect(openSwitcher()).toBe(false);
    expect(isSwitcherOpen()).toBe(false);
  });
});
