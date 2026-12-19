import { describe, expect, it } from "vitest";
import { tableModule } from "../src/steamClassTable";
import table from "../src/steamClasses.json";

const doc = (shown: string[]) => ({ getElementsByClassName: (c: string) => (shown.includes(c) ? [{}] : []) }) as unknown as Pick<Document, "getElementsByClassName">;
const sets = { "A|B": [{ A: "a1-", B: "b1-" }, { A: "a2-", B: "b2-" }], "C": [{ C: "c-" }] };

describe("tabla de clases de Steam", () => {
  it("devuelve el único módulo, o el primero si no hay documento", () => {
    expect(tableModule(["C"], null, sets)).toEqual({ C: "c-" });
    expect(tableModule(["A", "B"], null, sets)).toEqual({ A: "a1-", B: "b1-" });
    expect(tableModule(["Z"], null, sets)).toBeUndefined();
  });
  it("con dos candidatos, el que se ve en el documento", () => {
    expect(tableModule(["A", "B"], doc(["b2-"]), sets)).toEqual({ A: "a2-", B: "b2-" });
    expect(tableModule(["A", "B"], doc([]), sets)).toEqual({ A: "a1-", B: "b1-" });
  });
  it("la tabla incluida trae las franjas, el menú y todo el tema de Inicio", () => {
    const t = (table as { sets: Record<string, unknown[]> }).sets;
    for (const k of ["Header|DashboardBar", "BasicFooter|FooterLegend", "ItemOuter|ItemIcon|ActiveDot|Menu", "RecentSection|BackstackRootTest", "GamepadLibrary|CollectionContents"]) expect(t[k]?.length, k).toBeGreaterThan(0);
    expect(Object.values(t).every((v) => v.length > 0)).toBe(true);
  });
});
