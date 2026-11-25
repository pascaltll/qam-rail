// Ruta del teclado grande: abrir, cerrar con animación de salida (una sola vez), ruta vieja, desmontaje inesperado y gancho de CDP.
import { createElement as h, act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const nav = vi.hoisted(() => ({ Navigate: vi.fn(), NavigateBack: vi.fn() }));
vi.mock("@decky/ui", () => ({
  Focusable: ({ children, className, style }: Record<string, unknown>) => h("div", { className, style }, children as never),
  DialogButton: ({ children, className, onClick, ...rest }: Record<string, unknown>) => h("button", { className, onClick: onClick as never, "data-qk": rest["data-qk"] }, children as never),
  Navigation: nav, Router: {}, showModal: vi.fn(), findModuleExport: () => undefined,
}));
const ov = vi.hoisted(() => vi.fn(async (_on?: boolean, _why?: string) => ({ ok: true })));
vi.mock("../src/qamDesktop", () => ({ desktopKey: vi.fn(async () => ({ ok: true })), qamEvent: vi.fn(async () => undefined), desktopOverlay: (on: boolean, why?: string) => ov(on, why) }));
vi.mock("../src/keyboard", () => ({ kbNote: vi.fn() }));
import { BigKeyboardPage } from "../src/BigKeyboardPage";
import { closeBigKeyboard, installKbHook, isBigKeyboardOpen, openBigKeyboard, toggleBigKeyboard } from "../src/bigKeyboard";
import { KB_OUT_MS } from "../src/kbStyle";

let root: ReturnType<typeof createRoot> | null = null;
let host: HTMLDivElement;
const mount = async () => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); await act(async () => { root!.render(h(BigKeyboardPage)); }); };
const unmount = async () => { await act(async () => { root?.unmount(); }); root = null; host?.remove(); };
const wrap = () => host.querySelector(".qk-wrap") as HTMLElement | null;

beforeEach(() => { vi.useFakeTimers(); nav.Navigate.mockReset(); nav.NavigateBack.mockReset(); ov.mockClear(); try { window.localStorage.removeItem("qam-rail:fx"); } catch { /* nada */ } });
afterEach(async () => { await unmount(); vi.useRealTimers(); if (isBigKeyboardOpen()) { closeBigKeyboard(); } });

describe("ruta del teclado grande", () => {
  it("abierto por nosotros: se dibuja el teclado con la animación de entrada y sin cerrarse", async () => {
    expect(openBigKeyboard()).toBe(true);
    await mount();
    expect(wrap()).not.toBeNull();
    expect(wrap()!.className).not.toContain("qk-out");
    expect(nav.NavigateBack).not.toHaveBeenCalled();
  });
  it("cerrar (Steam+Y, B…): primero la animación de salida; la ruta se cierra a los KB_OUT_MS y el overlay baja", async () => {
    openBigKeyboard(); await mount(); ov.mockClear();
    act(() => closeBigKeyboard());
    expect(wrap()!.className).toContain("qk-out");
    expect(nav.NavigateBack).not.toHaveBeenCalled();
    expect(ov).not.toHaveBeenCalled();
    await act(async () => { vi.advanceTimersByTime(KB_OUT_MS - 5); });
    expect(nav.NavigateBack).not.toHaveBeenCalled();
    await act(async () => { vi.advanceTimersByTime(10); });
    expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
    expect(ov).toHaveBeenCalledWith(false, "teclado");
    expect(isBigKeyboardOpen()).toBe(false);
  });
  it("B y Steam+Y casi a la vez, y el botón ✕: se cierra una sola vez", async () => {
    openBigKeyboard(); await mount(); ov.mockClear();
    act(() => { closeBigKeyboard(); closeBigKeyboard(); });
    await act(async () => { (host.querySelector('[data-qk="close"]') as HTMLButtonElement).click(); });
    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
    expect(ov.mock.calls.filter((c) => c[0] === false)).toHaveLength(1);
  });
  it("Steam+Y alterna: abre, y estando abierto cierra con animación; mientras sale, otro Steam+Y no reabre ni cierra dos veces", async () => {
    const now = 10_000;
    expect(toggleBigKeyboard(now)).toBe(true);           // abre
    await mount();
    expect(toggleBigKeyboard(now + 800)).toBe(true);      // cierra (animado)
    expect(toggleBigKeyboard(now + 1600)).toBe(true);     // otra pulsación durante la salida: se ignora dentro
    await act(async () => { vi.advanceTimersByTime(1000); });
    expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
    expect(nav.Navigate).toHaveBeenCalledTimes(1);
  });
  it("se puede abrir y cerrar varias veces seguidas con una ruta nueva cada vez", async () => {
    for (let i = 0; i < 3; i++) {
      nav.NavigateBack.mockClear();
      expect(openBigKeyboard()).toBe(true);
      await mount();
      expect(wrap()!.className).not.toContain("qk-out");
      act(() => closeBigKeyboard());
      await act(async () => { vi.advanceTimersByTime(KB_OUT_MS + 10); });
      expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
      await unmount();
    }
    expect(isBigKeyboardOpen()).toBe(false);
  });
  it("en modo sin animaciones (fx «no») cierra enseguida", async () => {
    window.localStorage.setItem("qam-rail:fx", "no");
    openBigKeyboard(); await mount();
    act(() => closeBigKeyboard());
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
    expect(wrap()!.className).toContain("qk-lite");
  });
  it("ruta vieja del historial (no la abrimos nosotros): no dibuja nada y vuelve atrás", async () => {
    expect(isBigKeyboardOpen()).toBe(false);
    await mount();
    expect(wrap()).toBeNull();
    expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
  });
  it("Steam desmonta la ruta por su cuenta: el overlay baja y NO se vuelve atrás (ya está en otra página)", async () => {
    openBigKeyboard(); await mount(); ov.mockClear();
    await unmount();
    expect(ov).toHaveBeenCalledWith(false, "teclado");
    expect(nav.NavigateBack).not.toHaveBeenCalled();
    expect(isBigKeyboardOpen()).toBe(false);
    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(nav.NavigateBack).not.toHaveBeenCalled();
  });
  it("sin la página montada, cerrar es inmediato", () => {
    openBigKeyboard();
    closeBigKeyboard();
    expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
  });
});

describe("gancho para pruebas por CDP", () => {
  it("expone open, close e isOpen y se puede quitar", () => {
    const off = installKbHook();
    const k = (window as unknown as { __qamRailKb: { open: () => boolean; close: () => void; isOpen: () => boolean } }).__qamRailKb;
    expect(k.isOpen()).toBe(false);
    expect(k.open()).toBe(true); expect(k.isOpen()).toBe(true);
    k.close(); expect(k.isOpen()).toBe(false);
    off();
    expect((window as unknown as Record<string, unknown>).__qamRailKb).toBeUndefined();
  });
});
