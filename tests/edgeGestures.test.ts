import { describe, expect, it } from "vitest";
import { EDGES, edgeLabel, nextAction, isConnected } from "../src/edgeGestures";

describe("gestos de borde (ajustes)", () => {
  it("cicla nada → QAM → teclado → app anterior → ver apps → atrás → volver a Steam → nada", () => {
    expect(nextAction("none")).toBe("qam");
    expect(nextAction("qam")).toBe("keyboard");
    expect(nextAction("keyboard")).toBe("switcher");
    expect(nextAction("switcher")).toBe("recents");
    expect(nextAction("recents")).toBe("back");
    expect(nextAction("back")).toBe("home");
    expect(nextAction("home")).toBe("none");
  });
  it("una acción sin función pasa a «nada» y se rotula como tal", () => {
    expect(nextAction("notifications")).toBe("none");
    expect(isConnected("back")).toBe(true);
    expect(edgeLabel("left", "notifications")).toBe("Izquierda: avisos (sin función)");
    expect(edgeLabel("top", "qam")).toBe("Arriba: QAM");
  });
  it("hay cuatro bordes", () => { expect(EDGES).toHaveLength(4); });
});
