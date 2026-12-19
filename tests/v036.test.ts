import { describe, expect, it, vi } from "vitest";

vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => null) }));
vi.mock("@decky/ui", () => ({ findModuleExport: () => undefined, getGamepadNavigationTrees: () => [] }));
vi.mock("../src/panelBridge", () => ({ callPanel: vi.fn(), rpc: { state: vi.fn() } }));

import { nearestFps } from "../src/gameKind";
import { unknownTags } from "../src/social";
import { renderBB } from "../src/bbcode";

describe("límite de FPS", () => {
  it("opción de FPS más cercana (sin contar «sin límite»)", () => {
    expect(nearestFps([0, 15, 30, 60], 40)).toBe(30);
    expect(nearestFps([0, 30, 40, 60], 40)).toBe(40);
    expect(nearestFps([0, 30, 60], 45)).toBe(60); // empate → la mayor
    expect(nearestFps([0], 40)).toBeNull();
  });
});

describe("efectos del chat", () => {
  it("detecta etiquetas desconocidas y no las conocidas", () => {
    expect(unknownTags('hola [b]x[/b] [sticker type="a"][/sticker]')).toEqual([]);
    expect(unknownTags("[fireworks][/fireworks]")).toEqual(["fireworks"]);
    expect(unknownTags("[chateffect=confetti]")).toEqual(["chateffect"]);
  });
  it("una etiqueta desconocida vacía se pinta como efecto, no se pierde", () => {
    const nodes = renderBB("[fireworks][/fireworks]");
    expect(JSON.stringify(nodes)).toContain("Efecto");
    expect(JSON.stringify(renderBB("[b]hola[/b]"))).not.toContain("Efecto");
  });
});
