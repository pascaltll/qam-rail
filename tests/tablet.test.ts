import { createElement as h, act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const be: Record<string, ReturnType<typeof vi.fn<(...a: unknown[]) => Promise<unknown>>>> = {};
vi.mock("@decky/api", () => ({ callable: (n: string) => (...a: unknown[]) => (be[n] ??= vi.fn(async () => ({})))(...a) }));
vi.mock("@decky/ui", () => ({
  Focusable: ({ children, onActivate: _a, onGamepadFocus: _f, onGamepadBlur: _b, noFocusRing: _n, onSecondaryButton: _s, onSecondaryActionDescription: _d, ...p }: Record<string, unknown>) => h("div", p, children as never),
  DialogButton: () => null, Navigation: { OpenQuickAccessMenu: vi.fn(), Navigate: vi.fn(), NavigateBack: vi.fn() }, Router: {}, showModal: vi.fn(), findModuleExport: () => undefined,
}));
import { buildSections } from "../src/deskOrg";
import type { DesktopApp } from "../src/qamDesktop";
import { chooseBlocks, deskBlocks, deskTabs, firstApps, liftCloses, liftKind, setTablet, tabletOn } from "../src/tablet";
import { TabletDesk } from "../src/TabletDesk";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const app = (key: string, source: DesktopApp["source"], group: string): DesktopApp => ({ key, name: key, source, exec: [], icon: null, group, desktop: null });
const APPS = [app("Firefox", "flatpak", "Navegadores"), app("Hydra", "appimage", "Juegos y emuladores"), app("Kate", "system", "Herramientas")];

describe("modo tableta: lógica", () => {
  beforeEach(() => window.localStorage.clear());
  it("al apagarlo devuelve el táctil que había, aunque se encienda dos veces", () => {
    const prev = { on: true, full: false, text: false, edges: true, table: { top: "qam", bottom: "none", left: "none", right: "none" } as const };
    expect(tabletOn()).toBe(false);
    setTablet(true, prev); setTablet(true, { ...prev, full: true });
    expect(tabletOn()).toBe(true);
    expect(setTablet(false)).toEqual(prev);
    expect(tabletOn()).toBe(false);
  });
  it("pestañas: sin vacías, con AppImage; cada bloque trae lo suyo", () => {
    const s = buildSections(APPS, [], ["Kate"], [], {});
    expect(deskTabs(APPS, s).map((t) => `${t.id}:${t.count}`)).toEqual(["todo:3", "favoritas:1", "appimage:1", "g:Navegadores:1", "g:Juegos y emuladores:1"]);
    expect(deskBlocks("appimage", APPS, s)[0].apps.map((a) => a.key)).toEqual(["Hydra"]);
    expect(deskBlocks("todo", APPS, s).flatMap((b) => b.apps.map((a) => a.key)).sort()).toEqual(["Firefox", "Hydra", "Kate"]);
  });
  it("elegir: lo de fuera, por motivo, y luego lo que se ve", () => {
    expect(chooseBlocks([APPS[0], { ...APPS[2], hidden: true, why: "Del sistema" }]).map((b) => [b.title, b.apps.length])).toEqual([["Fuera de la mesa: del sistema", 1], ["En la mesa", 1]]);
  });
  it("primero lo que cabe: corta por el número pedido sin perder el orden", () => {
    const b = [{ title: "a", apps: APPS }, { title: "b", apps: APPS }];
    expect(firstApps(b, 4).map((x) => x.apps.length)).toEqual([3, 1]);
    expect(firstApps(b, 3).map((x) => x.title)).toEqual(["a"]);
    expect(firstApps(b, 99)).toEqual(b);
  });
  it("tirar hacia arriba cierra; de lado o poco, no", () => {
    expect(liftKind(3, -6)).toBe("nada");
    expect(liftKind(4, -20)).toBe("sube");
    expect(liftKind(20, -10)).toBe("tira");
    expect(liftKind(0, 20)).toBe("tira");
    expect(liftCloses(-95, 900)).toBe(true);
    expect(liftCloses(-40, 50)).toBe(true);
    expect(liftCloses(-40, 400)).toBe(false);
    expect(liftCloses(60, 10)).toBe(false);
  });
});

describe("modo tableta: la mesa", () => {
  let box: HTMLElement, root: ReturnType<typeof createRoot>;
  const close = vi.fn();
  const $ = (q: string) => Array.from(box.querySelectorAll<HTMLElement>(q));
  const ev = (el: HTMLElement, t: string, x: number, y: number) => act(async () => { el.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x, clientY: y, pointerId: 1 })); });
  beforeEach(async () => {
    window.localStorage.clear(); close.mockClear();
    be.desktop_scan = vi.fn(async () => ({ ok: true, apps: APPS }));
    be.desktop_running = vi.fn(async () => ({ keys: ["Firefox"], apps: [{ key: "Firefox", name: "Firefox", source: "flatpak", icon: null }] }));
    be.desktop_pins = vi.fn(async () => ({ pins: [] }));
    be.desktop_run = vi.fn(async () => ({ ok: true }));
    be.desktop_shown = vi.fn(async () => ({ ok: true }));
    be.desktop_close = vi.fn(async () => ({ ok: true }));
    box = document.body.appendChild(document.createElement("div")); root = createRoot(box);
    await act(async () => { root.render(h(TabletDesk, { shown: true, front: null, close })); });
  });
  afterEach(() => { act(() => root.unmount()); box.remove(); });

  it("tocar una app la abre y cierra la mesa", async () => {
    await act(async () => { $("[data-app]").find((e) => e.textContent?.includes("Hydra"))!.click(); });
    expect(be.desktop_run).toHaveBeenCalledWith("Hydra");
    await vi.waitFor(() => expect(close).toHaveBeenCalled());
  });
  it("la hoja tapa la app de detrás hasta que la nueva tiene ventana; si ya estaba abierta, no espera", async () => {
    let ready!: (v: unknown) => void;
    be.desktop_shown = vi.fn(() => new Promise((r) => { ready = r; }));
    await act(async () => { $("[data-app]").find((e) => e.textContent?.includes("Hydra"))!.click(); });
    await vi.waitFor(() => expect(be.desktop_shown).toHaveBeenCalled());
    expect(close).not.toHaveBeenCalled();
    expect($("[data-sheet]")[0].style.visibility).toBe("visible");
    expect($("[data-sheet]")[0].textContent).toContain("Hydra");
    await act(async () => { ready({ ok: true }); });
    await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    be.desktop_shown.mockClear(); be.desktop_run.mockResolvedValueOnce({ ok: true, already: true });
    await act(async () => { $("[data-card]")[0].click(); });
    await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(2));
    expect(be.desktop_shown).not.toHaveBeenCalled();
  });
  it("si no abre, lo dice y la mesa se queda", async () => {
    be.desktop_run.mockResolvedValueOnce({ ok: false, error: "salió con código 127" });
    await act(async () => { $("[data-app]")[0].click(); });
    await vi.waitFor(() => expect($("[data-msg]")[0]?.textContent).toContain("127"));
    await vi.waitFor(() => expect($("[data-sheet]")[0].style.visibility).toBe("hidden"));
    expect(close).not.toHaveBeenCalled();
  });
  it("tirar una app abierta hacia arriba la cierra; de lado no hace nada", async () => {
    const c = $("[data-card]")[0];
    await ev(c, "pointerdown", 100, 100); await ev(c, "pointermove", 140, 98); await ev(c, "pointerup", 160, 98);
    expect(be.desktop_close).not.toHaveBeenCalled();
    await ev(c, "pointerdown", 100, 200); await ev(c, "pointermove", 101, 160); await ev(c, "pointermove", 101, 90);
    expect(c.style.transform).toContain("-110px");
    await ev(c, "pointerup", 101, 90);
    expect(be.desktop_close).toHaveBeenCalledWith("Firefox");
    expect(be.desktop_run).not.toHaveBeenCalled();
    expect(c.style.transform).toBe("");   // sigue abierta (pidió guardar, por ejemplo): la tarjeta vuelve a su sitio
  });
  const opt = (t: string) => $("[data-opt]").find((e) => e.textContent?.startsWith(t))!;
  it("la ✕ de la tarjeta cierra sin abrir; si la app pregunta algo, no se la mata: decide el usuario", async () => {
    be.desktop_close.mockResolvedValue({ ok: false, state: "pregunta" }); be.desktop_kill = vi.fn(async () => ({ ok: true }));
    await act(async () => { $("[data-shut]")[0].click(); });
    expect(be.desktop_close).toHaveBeenCalledWith("Firefox"); expect(be.desktop_run).not.toHaveBeenCalled();
    expect($("[data-ask]")[0].textContent).toContain("Firefox sigue abierta"); expect(be.desktop_kill).not.toHaveBeenCalled();
    await act(async () => { opt("Forzar cierre").click(); });
    expect(be.desktop_kill).toHaveBeenCalledWith("Firefox"); expect($("[data-ask]")).toHaveLength(0);
    await act(async () => { $("[data-shut]")[0].click(); });
    await act(async () => { opt("Ver Firefox").click(); });
    await vi.waitFor(() => expect(be.desktop_run).toHaveBeenCalledWith("Firefox"));
  });
  it("una app delicada avisa antes, y no vuelve a avisar", async () => {
    be.desktop_scan = vi.fn(async () => ({ ok: true, apps: [{ ...APPS[1], warn: "Es un juego." }] })); be.desktop_rule = vi.fn(async () => ({ ok: true }));
    await act(async () => { root.render(h(TabletDesk, { key: 2, shown: true, front: null, close })); });
    await act(async () => { $("[data-app]")[0].click(); });
    expect(be.desktop_run).not.toHaveBeenCalled(); expect($("[data-ask]")[0].textContent).toContain("Es un juego.");
    await act(async () => { opt("Abrir").click(); });
    expect(be.desktop_rule).toHaveBeenCalledWith("Hydra", null, null, true); expect(be.desktop_run).toHaveBeenCalledWith("Hydra");
  });
  it("lo escondido no sale; en «Elegir apps» se pone y se quita sin moverse de sitio", async () => {
    be.desktop_scan = vi.fn(async () => ({ ok: true, apps: [APPS[0], { ...APPS[2], hidden: true, why: "Del escritorio" }] })); be.desktop_rule = vi.fn(async () => ({ ok: true }));
    await act(async () => { root.render(h(TabletDesk, { key: 3, shown: true, front: null, close })); });
    const names = () => $("[data-app]").map((e) => e.querySelector("[data-name]")!.textContent);
    expect(names()).toEqual(["Firefox"]);
    await act(async () => { $("[data-tab]").find((e) => e.textContent === "Elegir apps")!.click(); });
    expect(names()).toEqual(["Kate", "Firefox"]); expect($("[data-app]")[0].hasAttribute("data-off")).toBe(true);
    await act(async () => { $("[data-app]")[0].click(); });
    expect(be.desktop_rule).toHaveBeenCalledWith("Kate", true, null, null); expect(names()).toEqual(["Kate", "Firefox"]);
    expect(be.desktop_run).not.toHaveBeenCalled();
  });
  it("la pestaña AppImage deja solo los AppImage", async () => {
    await act(async () => { $("[data-tab]").find((e) => e.textContent?.startsWith("AppImage"))!.click(); });
    expect($("[data-app]").map((e) => e.querySelector("[data-name]")!.textContent)).toEqual(["Hydra"]);
  });
});
