// dev.159: tu propio tema, tamaño y esquinas.
import { describe, expect, it, vi } from "vitest";
vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => ({})) }));
vi.mock("@decky/ui", () => ({ Focusable: () => null, DialogButton: () => null, Navigation: {}, Router: {}, findModuleExport: () => undefined }));
import { MY_DEFAULT, SIZE_ZOOM, buildPalette, hslToHex, myPalette, rgbOf, setUiPrefs, uiPrefs, currentPalette, setAppearanceMode, appearanceMode } from "../src/appearance";
import { ctrlRadius } from "../src/ui";
import { accentChoices } from "../src/QamAppearance";

const lum = (c: string) => {
  const [r, g, b] = rgbOf(c)!.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe("mi tema", () => {
  it("convierte tono/intensidad/luz a color", () => {
    expect(hslToHex(0, 100, 50)).toBe("#ff0000");
    expect(hslToHex(120, 100, 25)).toBe("#008000");
    expect(hslToHex(0, 0, 100)).toBe("#ffffff");
  });
  it("con cualquier tono e intensidad, en claro y oscuro, el texto se lee", () => {
    for (const light of [false, true]) for (let hue = 0; hue < 360; hue += 15) for (const sat of [0, 35, 70]) {
      const p = myPalette({ hue, sat, light });
      const where = `${light ? "claro" : "oscuro"} tono ${hue} int ${sat}`;
      for (const bg of [p.panel, p.card]) {
        expect(contrast(p.text, bg), where).toBeGreaterThanOrEqual(7);
        expect(contrast(p.muted, bg), where).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(p.text, p.track), where).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.onAccent, p.accent), where).toBeGreaterThanOrEqual(3);
    }
  });
  it("se elige como los demás temas y recuerda sus ajustes", () => {
    setAppearanceMode("own:mio");
    expect(appearanceMode()).toBe("own:mio");
    setUiPrefs({ mine: { hue: 0, sat: 60, light: true } });
    expect(currentPalette().panel).toBe(myPalette({ hue: 0, sat: 60, light: true }).panel);
    expect(buildPalette("own:mio", { accentPref: null, tokens: {}, doc: null }, MY_DEFAULT).panel).toBe(myPalette(MY_DEFAULT).panel);
    setAppearanceMode("rail");
  });
});

describe("esquinas y tamaño", () => {
  it("«rectas» y «redondas» cambian fichas y botones, no solo tarjetas", () => {
    setUiPrefs({ radius: "rectas" });
    expect(ctrlRadius(20)).toBe(8);
    setUiPrefs({ radius: "redondas" });
    expect(ctrlRadius(16)).toBe(22);
    setUiPrefs({ radius: "tema" });
    expect(ctrlRadius(16)).toBe(16);
  });
  it("tres tamaños y el normal no escala nada", () => {
    expect(SIZE_ZOOM).toEqual({ pequena: 0.92, normal: 1, grande: 1.1 });
    expect(uiPrefs().size ?? "normal").toBe("normal");
  });
});

describe("acento en una sola fila", () => {
  it("doce tonos, y el que ya tenías no desaparece", () => {
    expect(accentChoices(null)).toHaveLength(12);
    expect(accentChoices(accentChoices(null)[1])).toHaveLength(12);
    expect(accentChoices("#ff8a3d")[0]).toBe("#ff8a3d");
    expect(accentChoices("#ff8a3d")).toHaveLength(13);
  });
});
