import { describe, expect, it } from "vitest";
import { INK, NOTE_PALETTE, SLATE_PALETTE, noteCss, slate, tuneNote } from "../src/note";

describe("Pizarra", () => {
  it("cambia papel y tinta, también en el contorno dibujado", () => {
    const css = tuneNote(noteCss("h", "t"), { slate: true });
    expect(css).not.toContain(INK);
    expect(css).not.toContain("%232a2621");
    expect(css).toContain("%23f4f4f0");
  });
  it("el velo sigue oscuro y los contornos finos se aclaran", () => {
    expect(slate("a{background:rgba(42,38,33,.9)}b{border-color:rgba(42,38,33,.3)}")).toBe("a{background:rgba(42,38,33,.9)}b{border-color:rgba(244,244,240,.3)}");
  });
  it("el rotulador elegido también se apaga", () => { expect(tuneNote("x{color:#ffd630}", { slate: true, marker: "verde" })).toBe("x{color:#3f7a2a}"); });
  it("el panel lleva lo suyo de pizarra solo en oscuro", () => {
    expect(tuneNote(noteCss("h", "t"), { slate: true })).toContain("rgba(94,230,197,.42)");
    expect(tuneNote(noteCss("h", "t"), {})).not.toContain("rgba(94,230,197,.42)");
    expect(tuneNote("x{}", { slate: true })).toBe("x{}");
  });
  it("el tablero verde usa sus colores, también en el trazo de tiza y el marco", () => {
    const css = tuneNote(noteCss("h", "t"), { slate: true, board: "verde" });
    expect(css).toContain("#1f3d33"); expect(css).toContain("#8a6440"); expect(css).not.toContain("#1d1f24");
    expect(css).toContain("%23f3f1e4");
    expect(slate("b{border-color:rgba(42,38,33,.3)}", "verde")).toBe("b{border-color:rgba(243,241,228,.3)}");
  });
  it("el papel elegido (puntos, rayas, liso) cambia el fondo del panel en los tres tonos", () => {
    for (const tone of [{}, { slate: true }, { slate: true, board: "verde" as const }]) {
      const de = (paper: "puntos" | "rayas" | "liso") => tuneNote(noteCss("h", "t"), { ...tone, paper });
      const fondo = (css: string) => css.slice(css.lastIndexOf("[data-qr-page]{"), css.indexOf("background-size", css.lastIndexOf("[data-qr-page]{")));
      expect(fondo(de("puntos"))).toMatch(/radial-gradient\(#[0-9a-f]{6} 1px/);
      expect(fondo(de("rayas"))).toContain("calc(100% - 1px)");
      expect(fondo(de("liso"))).not.toMatch(/radial-gradient\(#[0-9a-f]{6} 1px|calc\(100% - 1px\)/);
    }
  });
  it("en claro no toca nada", () => { expect(tuneNote("x{color:#2a2621}", {})).toBe("x{color:#2a2621}"); expect(SLATE_PALETTE.accent).toBe("#5ee6c5"); expect(NOTE_PALETTE.accent).toBe("#6a3fd6"); });
});
