import { describe, expect, it, vi } from "vitest";

vi.mock("@decky/ui", () => ({ findClassModule: () => undefined, findSP: () => undefined, findModuleExport: () => undefined }));

import { noBarsCss } from "../src/steamBars";
import { menuCss } from "../src/steamMenu";

describe("sin franjas de Steam", () => {
  const c = { header: "cab", footer: "pie", legend: "ley" };
  it("quita las instrucciones y recoge la cabecera salvo al buscar", () => {
    const css = noBarsCss(c, "biblio", "pest", "fila");
    expect(css).toContain(".fila{padding-top:0!important}");
    expect(css).toContain(".pest{top:0!important;bottom:0!important}");
    expect(css).toContain(".pie{display:none!important}");
    expect(css).toContain("body[data-qrail] .cab");
    expect(css).toContain(":not([data-qrail-search]) .cab,");
    expect(css).toContain(".biblio{padding-top:0!important}");
  });
  it("sin clases no toca nada", () => { expect(noBarsCss({})).toBe(""); });
  it("el menú ocupa todo el alto", () => { expect(menuCss({ Menu: "m", Item: "i", ItemOuter: "o" }, true, true)).toContain("height:100%!important"); });
});
