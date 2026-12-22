// Conectividad de las zonas nuevas (páginas de Forge, hoja de opciones, selector de Inicio) con las reglas de Steam (navSteam.ts).
// La página se cuelga de un padre junto a una zona vecina, como la cabecera de Steam.
import { createElement as h, act, type FC, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const m = vi.hoisted(() => ({ replies: {} as Record<string, unknown>, modal: null as unknown }));
vi.mock("@decky/api", () => ({ callable: (name: string) => async () => m.replies[name] ?? {}, toaster: { toast: vi.fn() }, openFilePicker: vi.fn() }));
vi.mock("@decky/ui", async () => {
  const { createElement } = await import("react");
  const s = await import("./navSteam");
  const box = ({ children }: { children?: unknown }) => createElement("div", null, children as never);
  return { Focusable: s.Focusable, DialogButton: s.DialogButton, TextField: s.TextField, ModalRoot: box, ConfirmModal: box, Navigation: { Navigate: vi.fn() }, Router: {},
    showModal: (el: unknown) => { m.modal = el; }, findModuleExport: () => undefined, findSP: () => window };
});
vi.mock("../src/panelBridge", () => ({ rpc: {}, readTdp: vi.fn(), writeTdp: vi.fn(), bridgeDiag: () => ({}), callPanel: vi.fn(async () => ({})) }));

import { Focusable } from "@decky/ui";
import { ForgeHome } from "../src/ForgeHome";
import { ForgePage } from "../src/ForgePage";
import { ForgeExplore } from "../src/ForgeExplore";
import { ForgeNew } from "../src/ForgeNew";
import { openGameSheet } from "../src/GameSheet";
import { Selector } from "../src/Selector";
import { XSlider, setBodyDir } from "../src/ui";
import { setUiPrefs } from "../src/appearance";
import { islands, nameOf, press, RIGHT, stopsIn, UP } from "./navSteam";

let host: HTMLElement, root: Root;
const mount = async (page: ReactNode, around = "column") => {
  await act(async () => { root.render(h(Focusable, { "flow-children": around } as never, h(Focusable, { onActivate: () => undefined } as never, "vecina"), page)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 90)); });
  return stopsIn(host).filter((e) => nameOf(e) !== "vecina");
};

const card = (n: number, news = "") => ({ appid: n, title: `Juego ${n}`, variant: "", kind: "port", installed_version: "v1", available_version: news, state: "ready", key: `forgeinator:g${n}` });
const app = (n: number) => ({ appid: n, display_name: `Juego ${n}`, app_type: 1073741824, gameid: String(n), rt_last_time_played: 100 + n, installed: true });
const game = { id: 1, name: "Juego 1", gameid: "1", covers: [], heroes: [], installed: true, minutes: 0, last: 1, forge: card(1) } as never;

beforeEach(() => {
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  const apps = [1, 2, 3, 4].map(app);
  (window as unknown as Record<string, unknown>).appStore = { allApps: apps, GetAppOverviewByAppID: (id: number) => apps.find((a) => a.appid === id) };
  const release = (tag: string) => ({ tag, date: "2026-12-01", prerelease: false, installed: false, newer: true, linux: 1, windows: 0 });
  m.replies = {
    forge_games: [card(1, "v2"), card(2, "v2"), card(3), card(4)],
    forge_versions: { ok: true, releases: [release("v2"), release("v1")] }, forge_mine: { ok: true, id: "g1", need: true }, forge_jobs: { ok: true, jobs: [] },
    forge_cats: { ok: true, total: 9, installed: 2, platforms: [{ name: "N64", n: 4 }, { name: "GC", n: 5 }] },
    forge_plan: { ok: true, id: "g1", name: "Juego 1", tag: "v2", need: true, copy: "", versions: [release("v2"), release("v1")] }, forge_copies: { ok: true, rows: [] },
  };
});
afterEach(() => { act(() => root.unmount()); host.remove(); setBodyDir(null); });

describe("de cada zona se llega a las demás y se vuelve", () => {
  const pages: Array<[string, FC, number]> = [["Forge", ForgeHome, 7], ["Versiones", ForgePage, 4], ["Explorar", ForgeExplore, 5], ["Instalar", ForgeNew, 4]];
  for (const [title, Page, least] of pages) {
    it(title, async () => {
      const stops = await mount(h(Page));
      expect(stops.length).toBeGreaterThanOrEqual(least);
      expect(islands(stops)).toEqual([]);
    });
  }
  it("Hoja de opciones de un juego (Steam y Forge)", async () => {
    openGameSheet(game);
    const stops = await mount(m.modal as ReactNode);
    expect(stops.length).toBeGreaterThanOrEqual(7);
    expect(islands(stops)).toEqual([]);
  });
});

describe("un control que usa izquierda/derecha no se queda con arriba/abajo", () => {
  it("el selector de Inicio deja salir a lo que haya encima", async () => {
    const [sel] = await mount(h(Selector, { games: [game] }));
    expect(nameOf(press(sel, UP))).toBe("vecina");
    expect(press(sel, RIGHT)).toBe(sel); // cambia de juego, no de zona
    act(() => setUiPrefs({ skin: "libreta", noBars: true })); // cabecera de Steam recogida (invisible): ahí no hay que mandar el foco
    expect(press(sel, UP)).toBe(sel);
  });
  it("un deslizador fuera de la sección (el panel responde «no es mío»)", async () => {
    setBodyDir(() => false);
    const [bar] = await mount(h(XSlider, { label: "Brillo", icon: "", value: 40, min: 0, max: 100, step: 5, suffix: "%", onChange: () => undefined }));
    expect(nameOf(press(bar, UP))).toBe("vecina");
    setBodyDir(() => undefined); // dentro de la sección lo atiende el panel
    expect(press(bar, UP)).toBe(bar);
  });
});

it("todo lo que el panel cuenta como parada (data-qr=item) es parada también para Steam (tiene onActivate)", () => {
  const files = (import.meta as unknown as { glob: (p: string, o: object) => Record<string, string> }).glob("../src/*.tsx", { query: "?raw", import: "default", eager: true });
  const bad: string[] = [];
  expect(Object.keys(files).length).toBeGreaterThan(20);
  for (const [f, text] of Object.entries(files)) {
    for (const { index } of text.matchAll(/data-qr="item"/g)) {
      const start = text.lastIndexOf("<", index), tag = text.slice(start, start + text.slice(start).search(/[^=]>\s*\n/) + 1);
      if (tag.startsWith("<Focusable") && !/onActivate|\{\.\.\.pad\}/.test(tag)) bad.push(`${f}: ${tag.slice(0, 60)}`);
    }
  }
  expect(bad).toEqual([]);
});
