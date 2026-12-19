import { beforeEach, describe, expect, it, vi } from "vitest";
import { activePreset, lastPick, presetWatts, savePick, savePresetWatts, suggestedPreset } from "../src/powerPresets";

describe("potencia por juego: tres botones", () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } });
  });
  it("10, 15 y 25 W, dentro de lo que admite el equipo", () => {
    expect(presetWatts(7, 30)).toEqual({ ahorro: 10, equilibrado: 15, rendimiento: 25 });
    expect(presetWatts(12, 20)).toEqual({ ahorro: 12, equilibrado: 15, rendimiento: 20 });
  });
  it("los vatios se cambian y se recuerda el botón de cada juego", () => {
    savePresetWatts("equilibrado", 17);
    savePick("286690", "equilibrado");
    expect(presetWatts(7, 30).equilibrado).toBe(17);
    expect(lastPick("286690")).toBe("equilibrado");
    expect(lastPick("otro")).toBeNull();
  });
  it("marca el botón que coincide; con dos iguales, el pulsado", () => {
    const t = { ahorro: 10, equilibrado: 15, rendimiento: 15 };
    expect(activePreset(15, t, "rendimiento")).toBe("rendimiento");
    expect(activePreset(15, t, null)).toBe("equilibrado");
    expect(activePreset(18, t, "ahorro")).toBeNull();
  });
  it("el tipo de juego solo sugiere", () => {
    expect([suggestedPreset("simple"), suggestedPreset("medio"), suggestedPreset("exigente")]).toEqual(["ahorro", "equilibrado", "rendimiento"]);
  });
});
