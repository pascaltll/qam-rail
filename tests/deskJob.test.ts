import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const be: Record<string, ReturnType<typeof vi.fn<(...a: unknown[]) => Promise<unknown>>>> = {};
vi.mock("@decky/api", () => ({ callable: (n: string) => (...a: unknown[]) => (be[n] ??= vi.fn(async () => ({})))(...a) }));
const nav = vi.hoisted(() => ({ Navigate: vi.fn(), NavigateBack: vi.fn() }));
vi.mock("@decky/ui", () => ({
  Focusable: ({ children, onActivate: _a, onGamepadFocus: _f, onGamepadBlur: _b, noFocusRing: _n, onCancel: _c, onCancelActionDescription: _d, ...p }: Record<string, unknown>) => h("div", p, children as never),
  DialogButton: () => null, Navigation: nav, Router: {}, showModal: vi.fn(), findModuleExport: () => undefined,
}));
import { DeskJob } from "../src/DeskJob";
import { needsSheet, openFromPanel } from "../src/deskLaunch";
import { closeSwitcherNow, openSwitcher, switcherJob, toggleSwitcher, type SwitcherJob } from "../src/switcher";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("abrir desde el panel y cerrar con Select + B", () => {
  let box: HTMLElement, root: ReturnType<typeof createRoot>;
  const close = vi.fn();
  const $ = (q: string) => Array.from(box.querySelectorAll<HTMLElement>(q));
  const put = (job: SwitcherJob) => act(async () => { root.render(h(DeskJob, { job, shown: true, close })); });
  beforeEach(() => {
    for (const k of Object.keys(be)) delete be[k];
    close.mockClear(); nav.Navigate.mockClear();
    be.desktop_run = vi.fn(async () => ({ ok: true })); be.desktop_shown = vi.fn(async () => ({ ok: true }));
    box = document.body.appendChild(document.createElement("div")); root = createRoot(box);
  });
  afterEach(() => { act(() => root.unmount()); box.remove(); closeSwitcherNow(); });

  it("la hoja se queda hasta que la app tiene ventana", async () => {
    let ready!: (v: unknown) => void;
    be.desktop_shown = vi.fn(() => new Promise((r) => { ready = r; }));
    await put({ kind: "abrir", key: "ff", name: "Firefox", icon: null, warn: null });
    expect(close).not.toHaveBeenCalled(); expect($("[data-sheet]")[0].style.visibility).toBe("visible");
    await act(async () => { ready({ ok: true }); });
    await vi.waitFor(() => expect(close).toHaveBeenCalled());
  });
  it("si no abre, lo dice", async () => {
    await put({ kind: "abrir", key: "ff", name: "Firefox", icon: null, warn: null, run: Promise.resolve({ ok: false, error: "código 127" }) });
    await vi.waitFor(() => expect($("[data-ask]")[0]?.textContent).toContain("127"));
    expect(be.desktop_run).not.toHaveBeenCalled();
  });
  it("Select + B pregunta antes de cerrar la app que se ve", async () => {
    be.desktop_front = vi.fn(async () => ({ key: "ff" })); be.desktop_running = vi.fn(async () => ({ keys: ["ff"], apps: [{ key: "ff", name: "Firefox", source: "flatpak", icon: null }] }));
    be.desktop_close = vi.fn(async () => ({ ok: true }));
    await put({ kind: "cerrar" });
    await vi.waitFor(() => expect($("[data-ask]")[0]?.textContent).toContain("¿Cerrar Firefox?"));
    expect(be.desktop_close).not.toHaveBeenCalled();
    await act(async () => { $("[data-opt]")[0].click(); });
    expect(be.desktop_close).toHaveBeenCalledWith("ff"); expect(close).toHaveBeenCalled();
  });
  it("sin app delante no pregunta nada", async () => {
    be.desktop_front = vi.fn(async () => ({ key: null })); be.desktop_running = vi.fn(async () => ({ keys: [], apps: [] }));
    await put({ kind: "cerrar" });
    await vi.waitFor(() => expect(close).toHaveBeenCalled());
  });
  it("el encargo no se queda pegado: la siguiente vez sale la mesa", () => {
    openSwitcher({ kind: "cerrar" }); expect(switcherJob()).toEqual({ kind: "cerrar" }); expect(openSwitcher({ kind: "cerrar" })).toBe(false);
    closeSwitcherNow(); toggleSwitcher(99_000_000); expect(switcherJob()).toBeNull();
  });
  it("cuándo se usa la hoja", async () => {
    const a = { key: "ff", name: "Firefox" };
    expect(needsSheet(a, [], "rebote")).toBe(true); expect(needsSheet(a, ["ff"], "rebote")).toBe(false);
    expect(needsSheet(a, [], "no")).toBe(false); expect(needsSheet({ ...a, warn: "x" }, [], "no")).toBe(true);
    vi.useFakeTimers(); const after = vi.fn();
    await openFromPanel(a, vi.fn(), after); expect(after).toHaveBeenCalled(); expect(be.desktop_run).toHaveBeenCalledWith("ff");
    vi.advanceTimersByTime(400); expect(nav.Navigate).toHaveBeenCalled(); vi.useRealTimers();
  });
});
