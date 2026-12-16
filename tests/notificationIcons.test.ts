import { describe, expect, it } from "vitest";
import { fallbackTitle, groupOf, iconOf } from "../src/notifications";

describe("iconos de avisos", () => {
  it("cada tipo conocido lleva su icono y el resto la campana", () => {
    expect(iconOf(1)).not.toBe(iconOf(31));
    expect(iconOf(28)).not.toBe(iconOf(1));
    expect(iconOf(31)).toBe(iconOf(999));
  });
  it("sin título no repite el nombre del grupo", () => {
    for (const t of [1, 5, 28, 31, 999]) expect(fallbackTitle(t)).not.toBe(groupOf(t));
  });
});
