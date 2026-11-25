import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
const nav = vi.hoisted(() => ({ Navigate: vi.fn(), NavigateBack: vi.fn() }));
vi.mock("@decky/ui", () => ({ Navigation: nav }));
const ov = vi.hoisted(() => vi.fn(async (_on?: boolean, _why?: string) => ({ ok: true })));
vi.mock("../src/qamDesktop", () => ({ desktopOverlay: (on: boolean, why?: string) => ov(on, why) }));
import { BIG_KEYBOARD_ROUTE, closeBigKeyboard, kbPageReady, openBigKeyboard } from "../src/bigKeyboard";

const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

describe("teclado grande sobre la app", () => {
  beforeEach(() => { vi.useFakeTimers(); nav.Navigate.mockReset(); nav.NavigateBack.mockReset(); ov.mockClear(); });
  afterEach(async () => { closeBigKeyboard(); await flush(); vi.advanceTimersByTime(1000); vi.useRealTimers(); });
  it("abre: primero la ruta y el overlay NO sube todavía (la página lo sube al estar transparente)", () => {
    expect(openBigKeyboard()).toBe(true);
    expect(nav.Navigate).toHaveBeenCalledWith("/qam-rail/teclado");
    expect(ov).not.toHaveBeenCalled();
    expect(BIG_KEYBOARD_ROUTE).toBe("/qam-rail/teclado");
  });
  it("cuando la página está lista sube el overlay, una sola vez", () => {
    openBigKeyboard();
    kbPageReady(); kbPageReady();
    expect(ov).toHaveBeenCalledTimes(1);
    expect(ov).toHaveBeenCalledWith(true, "teclado");
  });
  it("si la página no llega, a los 600 ms sube el overlay de todos modos (respaldo)", () => {
    openBigKeyboard();
    vi.advanceTimersByTime(599); expect(ov).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2); expect(ov).toHaveBeenCalledWith(true, "teclado");
  });
  it("el respaldo no sube nada si ya subió, ni si se cerró antes", () => {
    openBigKeyboard(); kbPageReady(); ov.mockClear();
    vi.advanceTimersByTime(1000);
    expect(ov).not.toHaveBeenCalled();
    closeBigKeyboard(); ov.mockClear();
    openBigKeyboard(); closeBigKeyboard(); ov.mockClear();
    vi.advanceTimersByTime(1000);
    expect(ov).not.toHaveBeenCalledWith(true, "teclado");
  });
  it("kbPageReady sin abrir no hace nada", () => {
    kbPageReady();
    expect(ov).not.toHaveBeenCalled();
  });
  it("cierra: PRIMERO baja el overlay y DESPUÉS vuelve atrás (así no se ve la pantalla de Steam sobre la app)", async () => {
    openBigKeyboard(); kbPageReady(); ov.mockClear();
    const orden: string[] = [];
    ov.mockImplementation(async (on?: boolean) => { orden.push(`overlay ${on}`); return { ok: true }; });
    nav.NavigateBack.mockImplementation(() => { orden.push("atrás"); });
    closeBigKeyboard();
    expect(nav.NavigateBack).not.toHaveBeenCalled();   // todavía no: espera al backend
    await flush();
    expect(orden).toEqual(["overlay false", "atrás"]);
  });
  it("si el backend tarda o falla, vuelve atrás igualmente (a los 400 ms o al fallar), solo una vez", async () => {
    openBigKeyboard(); kbPageReady();
    ov.mockImplementation(() => new Promise(() => undefined) as never);   // nunca responde
    closeBigKeyboard(); await flush();
    expect(nav.NavigateBack).not.toHaveBeenCalled();
    vi.advanceTimersByTime(401);
    expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
    openBigKeyboard(); kbPageReady(); nav.NavigateBack.mockClear();
    ov.mockImplementation(async () => { throw new Error("x"); });
    closeBigKeyboard(); await flush(); vi.advanceTimersByTime(1000);
    expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
  });
  it("abrir estando abierto no navega dos veces", () => {
    openBigKeyboard(); nav.Navigate.mockClear();
    expect(openBigKeyboard()).toBe(true);
    expect(nav.Navigate).not.toHaveBeenCalled();
  });
  it("si la navegación falla, lo dice, no sube el overlay y no revienta", () => {
    nav.Navigate.mockImplementation(() => { throw new Error("x"); });
    expect(openBigKeyboard()).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(ov).not.toHaveBeenCalled();
  });
});
