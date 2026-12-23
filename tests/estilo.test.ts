// Guardián de la estética «Libreta» (docs/estilo-libreta.md): un color nuevo se añade a la guía antes que al código.
// @ts-ignore: el proyecto no trae los tipos de Node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const FILES = ["note", "switcherNote", "tabletCss", "steamHome", "steamGame", "steamPages", "steamDialogs", "steamMenu", "steamBars"].map((f) => `src/${f}.ts`).concat("src/Selector.tsx");
const guide = readFileSync("docs/estilo-libreta.md", "utf8").toLowerCase();

describe("estilo Libreta", () => {
  it("todos los colores de las hojas están en la guía", () => {
    const used = new Set(FILES.flatMap((f) => readFileSync(f, "utf8").match(/#[0-9a-fA-F]{6}\b/g) ?? []).map((c) => c.toLowerCase()));
    expect([...used].filter((c) => !guide.includes(c))).toEqual([]);
  });
  it("sin animaciones en bucle ni desenfoques", () => {
    for (const f of FILES) {
      const s = readFileSync(f, "utf8");
      expect(s, f).not.toMatch(/animation[^;}"']*infinite/);
      expect(s, f).not.toMatch(/backdrop-filter:\s*blur|filter:\s*blur/);
    }
  });
});
