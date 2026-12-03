import { describe, expect, it } from "vitest";
import { doublePress } from "../src/doublePress";

describe("doble QAM", () => {
  it("dos pulsos seguidos son doble; los ecos del mismo pulso no cuentan", () => {
    const d = doublePress(120, 500);
    expect(d.press(1000).kind).toBe("single");
    expect(d.press(1010).kind).toBe("repeat");      // OpenSideMenu + ToggleSideMenu del mismo pulso
    expect(d.press(1300).kind).toBe("double");
  });
  it("por defecto entra un doble a 0,8 s (medido en la Ally) pero no a 0,9 s", () => {
    const d = doublePress();
    d.press(0);
    expect(d.press(800).kind).toBe("double");
    const e = doublePress();
    e.press(0);
    expect(e.press(900).kind).toBe("single");
  });
  it("lentos son dos pulsos sueltos; tras un doble, el siguiente empieza de cero", () => {
    const d = doublePress(120, 500);
    expect(d.press(0).kind).toBe("single");
    expect(d.press(900).kind).toBe("single");
    expect(d.press(1200).kind).toBe("double");
    expect(d.press(1500).kind).toBe("single");      // no encadena un «triple»
  });
});
