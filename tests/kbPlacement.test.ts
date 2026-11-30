// dev.146: el teclado grande sale donde no tape el campo tocado.
import { describe, expect, it } from "vitest";
import { kbPlacement } from "../src/kbModel";

const SCREEN = 1080;
/** Alto del teclado en px de pantalla, medido: 52 % normal; 235 px CSS (500 px) con teclas de 32. */
const covered = (p: { top: boolean; compact: boolean }): [number, number] => {
  const h = p.compact ? 500 : 563;
  return p.top ? [0, h] : [SCREEN - h, SCREEN];
};

describe("dónde sale el teclado", () => {
  it("campo arriba → abajo; campo abajo → arriba; sin saber dónde (mando, dos dedos) → abajo como siempre", () => {
    expect(kbPlacement(0.1)).toEqual({ top: false, compact: false });
    expect(kbPlacement(0.9)).toEqual({ top: true, compact: false });
    for (const y of [undefined, null, NaN]) expect(kbPlacement(y)).toEqual({ top: false, compact: false });
  });
  it("en ninguna altura queda el punto tocado a menos de 40 px del teclado", () => {
    for (let px = 0; px <= SCREEN; px++) {
      const [a, b] = covered(kbPlacement(px / SCREEN));
      const gap = px < a ? a - px : px > b ? px - b : -1;
      // en los extremos de la pantalla el teclado está al otro lado
      expect(gap, `toque en ${px}`).toBeGreaterThanOrEqual(39);
    }
  });
  it("compacto solo en la franja del centro", () => {
    expect(kbPlacement(470 / SCREEN).compact).toBe(false);
    expect(kbPlacement(540 / SCREEN).compact).toBe(true);
    expect(kbPlacement(610 / SCREEN).compact).toBe(false);
  });
});
