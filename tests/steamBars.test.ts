import { describe, expect, it, vi } from "vitest";

vi.mock("@decky/ui", () => ({ findClassModule: () => undefined, findSP: () => undefined, findModuleExport: () => undefined, getGamepadNavigationTrees: () => [] }));

import { barsCss } from "../src/steamBars";

describe("franjas de Steam", () => {
  it("viste las dos con el color del panel", () => {
    const css = barsCss({ header: "h1 h2", footer: "f", legend: "l" }, "#121a16");
    expect(css).toContain(".f > .l{");
    expect(css).toContain(".h1.h2 > :not(:first-child)::before");
    expect(css).toContain("#121a16");
  });
  it("si Steam cambió sus clases, no toca nada", () => {
    expect(barsCss({}, "#000")).toBe("");
    expect(barsCss({ footer: "f" }, "#000")).toBe("");
  });
});

describe("franja de botones arriba", () => {
  const c = { header: "h1", footer: "f1", legend: "l1" };
  it("solo se mueve si se pide, y se aparta al buscar", () => {
    expect(barsCss(c, "#000000")).not.toContain("top:0!important");
    const css = barsCss(c, "#000000", false, true);
    expect(css).toContain("top:0!important");
    expect(css).toContain(".h1 input:focus");
    expect(css).toContain("[data-qrail-game]");
  });
});
