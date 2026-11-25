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
  it("sin la página montada, cerrar es inmediato (sin animación) y vuelve atrás tras bajar el overlay", async () => {
    openBigKeyboard();
    closeBigKeyboard();
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(nav.NavigateBack).toHaveBeenCalledTimes(1);
  });
  it("orden al abrir: escudo → espera a que acabe la transición de Steam → overlay → recién entonces entra el teclado", async () => {
    openBigKeyboard();
    // hermanos de la ruta que Steam pinta por encima (reloj, leyenda, página anterior)
    const sib = document.createElement("div"); document.body.appendChild(sib);
    await mount();
    const root = host.firstElementChild as HTMLElement;
    host.parentElement!.insertBefore(sib, host);   // hermano de la cadena de la ruta
    expect(root.style.background).toBe("transparent");
    expect(wrap()!.className).toContain("qk-pre");                           // oculto: la animación de entrada no se gasta sin verse
    expect(ov).not.toHaveBeenCalledWith(true, "teclado");                    // el overlay todavía NO
    await act(async () => { vi.advanceTimersByTime(40); });
    expect(ov).not.toHaveBeenCalledWith(true, "teclado");
    await act(async () => { vi.advanceTimersByTime(120); await Promise.resolve(); await Promise.resolve(); });   // ≥3 lecturas estables (150 ms)
    expect(ov.mock.calls.filter((c) => c[0] === true && c[1] === "teclado")).toHaveLength(1);   // sube una sola vez
    expect(wrap()!.className).toContain("qk-pre");                           // el overlay ya está, pero el teclado entra 60 ms después
    await act(async () => { vi.advanceTimersByTime(70); });
    expect(wrap()!.className).not.toContain("qk-pre");
    sib.remove();
  });
  it("el escudo oculta lo que Steam pinta a los lados mientras el teclado está abierto y lo devuelve al cerrar", async () => {
    openBigKeyboard();
    await mount();
    const outer = host.parentElement as HTMLElement;           // el cuerpo del documento
    const hermano = document.createElement("div"); hermano.style.visibility = "visible";
    outer.insertBefore(hermano, host);
    await act(async () => { vi.advanceTimersByTime(350); });   // repaso del escudo (cada 300 ms)
    expect(hermano.style.getPropertyValue("visibility")).toBe("hidden");
    act(() => closeBigKeyboard());
    await act(async () => { vi.advanceTimersByTime(KB_OUT_MS + 10); await Promise.resolve(); });
    await unmount();
    expect(hermano.style.getPropertyValue("visibility")).toBe("visible");   // su valor propio de antes
    hermano.remove();
  });
  it("si se cierra antes de que acabe la espera, el overlay no sube", async () => {
    openBigKeyboard(); await mount();
    act(() => closeBigKeyboard());
    await act(async () => { vi.advanceTimersByTime(KB_OUT_MS + 400); await Promise.resolve(); await Promise.resolve(); });
    expect(ov).not.toHaveBeenCalledWith(true, "teclado");
  });
  it("una ruta vieja (no abierta por nosotros) NO sube el overlay", async () => {
    await mount();
    expect(ov).not.toHaveBeenCalledWith(true, "teclado");
  });
});

describe("leyenda de Steam mientras el teclado está abierto", () => {
  const rect = (el: HTMLElement, r: { bottom: number; width: number; height: number }) => { el.getBoundingClientRect = () => ({ ...r, top: r.bottom - r.height, left: 0, right: r.width, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect; };
  const withFooter = () => {
    const footer = document.createElement("div"); footer.style.position = "absolute"; document.body.appendChild(footer);
    rect(footer, { bottom: 508, width: 902, height: 42 });
    Object.defineProperty(window, "innerWidth", { value: 902, configurable: true }); Object.defineProperty(window, "innerHeight", { value: 508, configurable: true });
    document.elementFromPoint = () => footer;
    return footer;
  };
  it("se oculta al abrir, el teclado llega hasta abajo (sin margen) y se devuelve al cerrar", async () => {
    const footer = withFooter();
    openBigKeyboard(); await mount();
    await act(async () => { vi.advanceTimersByTime(10); });
    expect(footer.style.getPropertyValue("display")).toBe("none");
    expect((host.firstElementChild as HTMLElement).style.inset.split(" ")[2]).toBe("0px");   // margen inferior 0
    act(() => closeBigKeyboard());
    await act(async () => { vi.advanceTimersByTime(KB_OUT_MS + 10); });
    await unmount();
    expect(footer.style.getPropertyValue("display")).toBe("");
    footer.remove();
  });
  it("si Steam la repinta, se vuelve a ocultar en el siguiente repaso (400 ms)", async () => {
    const footer = withFooter();
    openBigKeyboard(); await mount();
    await act(async () => { vi.advanceTimersByTime(10); });
    footer.style.setProperty("display", "flex");
    await act(async () => { vi.advanceTimersByTime(450); });
    expect(footer.style.getPropertyValue("display")).toBe("none");
    await unmount();
    expect(footer.style.getPropertyValue("display")).toBe("");
    footer.remove();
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
