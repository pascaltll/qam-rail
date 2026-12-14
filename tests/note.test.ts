import { describe, expect, it, vi } from "vitest";

vi.mock("@decky/ui", () => ({ findClassModule: () => undefined, findSP: () => undefined, findModuleExport: () => undefined, getGamepadNavigationTrees: () => [] }));

import { noteCss } from "../src/note";
import { barsCss } from "../src/steamBars";

describe("estilo Libreta", () => {
  it("la hoja del panel solo toca el panel con data-note", () => {
    const css = noteCss("h.ttf", "t.ttf");
    for (const line of css.split("\n").filter((l) => l.includes("{") && !l.startsWith("@") && !l.startsWith(" "))) expect(line.startsWith("[data-qrail-root][data-note]")).toBe(true);
    expect(css).toContain('url("h.ttf")');
  });
  it("las franjas pasan a tiras de papel solo en Libreta", () => {
    const c = { header: "h", footer: "f", legend: "l" };
    expect(barsCss(c, "#f6f1e4", true)).toContain("qrHand");
    expect(barsCss(c, "#121a16")).not.toContain("qrHand");
  });
});
