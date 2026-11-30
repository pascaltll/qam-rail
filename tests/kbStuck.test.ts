// dev.153: la pantalla del teclado no puede quedarse pegada (Ally 29-nov: «atrás» no la quitaba y cerrar no hacía nada).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
const nav = vi.hoisted(() => ({ Navigate: vi.fn(), NavigateBack: vi.fn() }));
vi.mock("@decky/ui", () => ({ Navigation: nav }));
vi.mock("../src/qamDesktop", () => ({ desktopOverlay: vi.fn(async () => ({ ok: true })) }));
import { closeBigKeyboard, isBigKeyboardOpen, kbRouteGone, openBigKeyboard, setKbExit } from "../src/bigKeyboard";

describe("teclado pegado", () => {
  beforeEach(() => { vi.useFakeTimers(); nav.Navigate.mockReset(); nav.NavigateBack.mockReset(); });
  afterEach(async () => { setKbExit(null); closeBigKeyboard(); kbRouteGone(); await vi.runAllTimersAsync(); vi.useRealTimers(); });

  it("si «atrás» no quita la página, sale a la biblioteca", async () => {
    openBigKeyboard(); nav.Navigate.mockReset();
    setKbExit(() => false);                    // la página sigue montada y su cierre animado ya se gastó
    closeBigKeyboard();
    expect(isBigKeyboardOpen()).toBe(false);   // aun así se cierra
    await vi.advanceTimersByTimeAsync(2000);
    expect(nav.NavigateBack).toHaveBeenCalled();
    expect(nav.Navigate).toHaveBeenCalledWith("/library/home");
  });
  it("si la página se fue con «atrás», no navega a ningún otro sitio", async () => {
    openBigKeyboard(); nav.Navigate.mockReset();
    closeBigKeyboard();
    setKbExit(null);
    await vi.advanceTimersByTimeAsync(2000);
    expect(nav.Navigate).not.toHaveBeenCalled();
  });
  it("si se volvió a abrir enseguida, no lo saca", async () => {
    openBigKeyboard();
    setKbExit(() => false);
    closeBigKeyboard();
    openBigKeyboard(); nav.Navigate.mockReset();
    await vi.advanceTimersByTimeAsync(2000);
    expect(nav.Navigate).not.toHaveBeenCalledWith("/library/home");
  });
});
