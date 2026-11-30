import { describe, expect, it, vi } from "vitest";
vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => ({})) }));
vi.mock("@decky/ui", () => ({ Focusable: () => null, DialogButton: () => null, Navigation: {}, Router: {}, showModal: vi.fn(), findModuleExport: () => undefined }));
import { withAlpha } from "../src/ui";
import { toneStyle } from "../src/uiKit";

describe("piezas del rediseño", () => {
  it("withAlpha: hex con alfa en hex y cualquier otro formato con color-mix", () => {
    expect(withAlpha("#ff8a3d", 0.5)).toBe("#ff8a3d80");
    expect(withAlpha("#ff8a3d", 0)).toBe("#ff8a3d00");
    expect(withAlpha("#ff8a3d", 2)).toBe("#ff8a3dff");
    expect(withAlpha("rgba(235, 238, 248, 0.68)", 0.35)).toBe("color-mix(in srgb, rgba(235, 238, 248, 0.68) 35%, transparent)");
    expect(withAlpha("var(--x)", 0.2)).toContain("color-mix");
  });
  it("las zonas táctiles de todos los tonos son de 48 px o más", () => {
    for (const tone of ["primary", "normal", "danger", "ghost"] as const) for (const stack of [false, true]) expect(toneStyle(tone, stack).h).toBeGreaterThanOrEqual(48);
  });
  it("el botón principal es el más alto y las fichas apiladas más que las de fila", () => {
    expect(toneStyle("primary", false).h).toBeGreaterThan(toneStyle("normal", false).h);
    expect(toneStyle("normal", true).h).toBeGreaterThan(toneStyle("normal", false).h);
  });
});
