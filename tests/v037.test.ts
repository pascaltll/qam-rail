import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => null) }));
vi.mock("@decky/ui", () => ({ findModuleExport: () => undefined, getGamepadNavigationTrees: () => [] }));

import { hzFor, kindChosen, kindOf, setKind } from "../src/gameKind";
import { situationOf } from "../src/situation";
import { activeHomeMode, loadHomeModes, onHomeModesChange } from "../src/homeModes";

describe("una sola elección de tipo de juego", () => {
  beforeEach(() => window.localStorage.clear());
  it("sin elegir: por el nombre (emulador → simple) o medio", () => {
    expect(kindOf("1", "RetroArch")).toBe("simple");
    expect(kindOf("2", "Cyberpunk 2077")).toBe("medio");
    expect(kindChosen("2")).toBe(false);
  });
  it("elegir el tipo cambia el modo de Inicio de ese juego, y avisa", () => {
    const f = vi.fn();
    const off = onHomeModesChange(f);
    setKind("730", "exigente");
    off();
    expect(kindOf("730")).toBe("exigente");
    expect(kindChosen("730")).toBe(true);
    expect(activeHomeMode(loadHomeModes(), { key: "730", name: "x" }, false)).toBe("juego-exigente");
    expect(f).toHaveBeenCalled();
  });
  it("adopta lo elegido en 0.36 una sola vez", () => {
    window.localStorage.setItem("qam-rail:gamekind", JSON.stringify({ "9": { kind: "simple", save: true } }));
    expect(kindOf("9", "Juego")).toBe("simple");
    expect(loadHomeModes().perGame["9"]).toBe("juego-retro");
  });
});

describe("apps abiertas y 40 FPS (0.38)", () => {
  beforeEach(() => window.localStorage.clear());
  it("un navegador, YouTube o el lanzador no son un juego", () => {
    expect(kindOf("a", "Mozilla Firefox")).toBe("app");
    expect(kindOf("b", "hub")).toBe("app");
    expect(kindOf("c", "MiniTube")).toBe("app");
    expect(kindOf("d", "Metro 2033 Redux")).toBe("medio");
    expect(activeHomeMode(loadHomeModes(), { key: "a", name: "Mozilla Firefox" }, false)).toBe("pelicula");
  });
  it("se puede corregir a mano en los dos sentidos", () => {
    setKind("b", "simple"); expect(kindOf("b", "hub")).toBe("simple");
    setKind("d", "app"); expect(kindOf("d", "Metro 2033 Redux")).toBe("app");
  });
  it("el modo «amigos» guardado de antes cae en escritorio", () => {
    window.localStorage.setItem("qam-rail:home-modes", JSON.stringify({ manual: "amigos", perGame: {}, pins: {} }));
    expect(activeHomeMode(loadHomeModes(), null, false)).toBe("escritorio");
  });
  it("las pruebas de una app se guardan aparte", () => {
    expect(situationOf(true, 1921, true, "app").key).toBe("app-cargador");
    expect(situationOf(true, 1921, false, "medio").key).toBe("juego.medio");
  });
  it("40 FPS piden la pantalla a 80 Hz (Steam solo limita a divisores del refresco)", () => {
    expect(hzFor(40, 40, 120)).toBe(80);
    expect(hzFor(30, 40, 120)).toBe(60);
    expect(hzFor(40, 60, 60)).toBeNull();
  });
});
