import { describe, expect, it } from "vitest";
import { paintFor, rgba } from "../src/noteInk";

describe("tinta en columnas de plugins", () => {
  const white = rgba("rgb(255, 255, 255)"), dark = rgba("rgb(35, 38, 46)"), none = rgba("rgba(0, 0, 0, 0)");
  it("bloque oscuro con texto blanco pasa a papel y tinta", () => {
    expect(paintFor(dark, white, false, false, false)).toMatchObject({ background: "#fbf8ef", keep: false });
    expect(paintFor(none, white, false, false, false).color).toBeTruthy();
  });
  it("una ficha de color conserva su icono blanco", () => {
    const tile = paintFor(rgba("rgb(40, 125, 142)"), white, false, false, false);
    expect(tile.keep).toBe(true);
    expect(paintFor(rgba("rgb(100, 112, 133)"), white, false, false, false).keep).toBe(true);
    expect(paintFor(none, white, false, false, tile.keep)).toEqual({ keep: true });
  });
  it("el texto de color claro se oscurece y la pista pequeña se ve", () => {
    expect(paintFor(none, rgba("rgb(90, 220, 120)"), false, false, false).color).toBe("rgb(45,110,60)");
    expect(paintFor(dark, white, true, true, false).background).toBe("#d9cfb6");
    expect(paintFor(rgba("rgba(255, 255, 255, 0.15)"), white, true, false, false).background).toBe("#d9cfb6");
  });
});
