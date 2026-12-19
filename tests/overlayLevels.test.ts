import { describe, expect, it, vi } from "vitest";
vi.mock("@decky/ui", () => ({ findModuleExport: () => undefined }));
vi.mock("@decky/api", () => ({ callable: () => vi.fn() }));
import { OVERLAY_LEVELS } from "../src/steamPerf";

describe("niveles del indicador de FPS", () => {
  it("de menos a más información, con los números de Steam", () => {
    expect(OVERLAY_LEVELS.map((l) => [l.label, l.value])).toEqual([["No", 0], ["FPS", 4], ["Barra", 1], ["Medio", 2], ["Todo", 3]]);
  });
});
