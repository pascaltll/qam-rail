import { describe, expect, it, vi } from "vitest";

vi.mock("@decky/ui", () => ({ findClassModule: () => undefined, findSP: () => undefined, findModuleExport: () => undefined, getGamepadNavigationTrees: () => [] }));
import { barsCss, classesFromDocument, noBarsCss } from "../src/steamBars";

const doc = (footer: string | null, legend: string, header: boolean) => ({
  getElementById: (id: string) => (id === "Footer" && footer !== null ? ({ firstElementChild: { className: legend } } as unknown as HTMLElement) : null),
  querySelector: (q: string) => (header && q === ".FlexGrowUniversalSearch" ? ({} as Element) : null),
}) as unknown as Document;

describe("franjas leídas del documento", () => {
  it("pie por id, instrucciones por la clase de su primer hijo y cabecera por su clase fija", () => {
    expect(classesFromDocument(doc("x", "Yxmu0m3ras8- extra", true))).toEqual({ footer: "#Footer", legend: "Yxmu0m3ras8-", header: "FlexGrowUniversalSearch" });
  });
  it("lo que falte se deja sin poner", () => {
    expect(classesFromDocument(doc(null, "", true))).toEqual({ header: "FlexGrowUniversalSearch" });
    expect(classesFromDocument(null)).toEqual({});
  });
  it("las reglas usan el id y escapan las clases que empiezan por cifra", () => {
    const c = classesFromDocument(doc("x", "9abc-", true));
    expect(noBarsCss(c)).toContain(":root:root body #Footer{display:none!important}");
    expect(barsCss(c, "#111")).toContain("#Footer > .\\39 abc-");
  });
});
