// dev.152: abrir el QAM con el teclado grande puesto cierra primero el teclado y luego abre el panel (como en Android).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
const nav = vi.hoisted(() => ({ Navigate: vi.fn(), NavigateBack: vi.fn() }));
vi.mock("@decky/ui", () => ({ Navigation: nav }));
vi.mock("../src/qamDesktop", () => ({ desktopOverlay: vi.fn(async () => ({ ok: true })) }));
import { closeBigKeyboardNow, isBigKeyboardOpen, kbRouteGone, openBigKeyboard, yieldToPanel } from "../src/bigKeyboard";

describe("el teclado cede el sitio al panel", () => {
  const menus = { close: vi.fn(), open: vi.fn() };
  beforeEach(() => { vi.useFakeTimers(); menus.close.mockReset(); menus.open.mockReset(); });
  afterEach(() => { closeBigKeyboardNow(); kbRouteGone(); vi.runAllTimers(); vi.useRealTimers(); });

  it("sin teclado no hace nada", () => {
    expect(yieldToPanel(menus)).toBe(false);
    expect(menus.close).not.toHaveBeenCalled();
  });
  it("cierra el menú y el teclado, y abre el panel solo cuando la pantalla del teclado ya no está", async () => {
    openBigKeyboard();
    expect(yieldToPanel(menus)).toBe(true);
    expect(menus.close).toHaveBeenCalledTimes(1);
    expect(isBigKeyboardOpen()).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(nav.NavigateBack).toHaveBeenCalled();
    expect(menus.open).not.toHaveBeenCalled();   // la ruta aún no se ha desmontado
    kbRouteGone();                               // la página avisa al desmontarse
    await vi.advanceTimersByTimeAsync(200);
    expect(menus.open).toHaveBeenCalledTimes(1);
    kbRouteGone(); await vi.advanceTimersByTimeAsync(3000);
    expect(menus.open).toHaveBeenCalledTimes(1);
  });
  it("si la página no avisa, abre igualmente a los 2 s, una sola vez", async () => {
    openBigKeyboard();
    yieldToPanel(menus);
    await vi.advanceTimersByTimeAsync(2500);
    expect(menus.open).toHaveBeenCalledTimes(1);
  });
});
