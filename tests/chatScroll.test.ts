import { describe, expect, it } from "vitest";
import { scrollStep } from "../src/chatScroll";

describe("historial del chat con la cruceta", () => {
  it("sube y baja a pasos sin pasarse", () => {
    expect(scrollStep(500, 1000, 300, "up", 140)).toBe(360);
    expect(scrollStep(100, 1000, 300, "up", 140)).toBe(0);
    expect(scrollStep(650, 1000, 300, "down", 140)).toBe(700);
  });
  it("en los bordes, o si cabe entero, deja salir al foco", () => {
    expect(scrollStep(0, 1000, 300, "up")).toBeNull();
    expect(scrollStep(700, 1000, 300, "down")).toBeNull();
    expect(scrollStep(0, 200, 300, "down")).toBeNull();
  });
});

import { vi } from "vitest";
vi.mock("@decky/ui", () => ({}));
describe("frase de un efecto", () => {
  it("tuyo en segunda persona, ajeno con nombre", async () => {
    const { effectLine } = await import("../src/chatEffects");
    expect(effectLine("snowball", true, "")).toBe("Lanzaste una bola de nieve");
    expect(effectLine("snow", false, "Ana")).toBe("Ana hizo nevar");
  });
});
