import { describe, expect, it } from "vitest";
import { INK, NOTE_PALETTE, SLATE_PALETTE, noteCss, slate, tuneNote } from "../src/note";

describe("Pizarra", () => {
  it("cambia papel y tinta, también en el contorno dibujado", () => {
    const css = tuneNote(noteCss("h", "t"), { slate: true });
    expect(css).not.toContain(INK);
    expect(css).not.toContain("%232a2621");
    expect(css).toContain("%23ece5d4");
  });
  it("el velo sigue oscuro y los contornos finos se aclaran", () => {
    expect(slate("a{background:rgba(42,38,33,.9)}b{border-color:rgba(42,38,33,.3)}")).toBe("a{background:rgba(42,38,33,.9)}b{border-color:rgba(236,229,212,.3)}");
  });
  it("el rotulador elegido también se apaga", () => { expect(tuneNote("x{color:#ffd630}", { slate: true, marker: "verde" })).toBe("x{color:#3f6b22}"); });
  it("en claro no toca nada", () => { expect(tuneNote("x{color:#2a2621}", {})).toBe("x{color:#2a2621}"); expect(SLATE_PALETTE.accent).toBe(NOTE_PALETTE.accent); });
});
