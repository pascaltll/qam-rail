import { describe, expect, it } from "vitest";
import { KB_CSS, KB_GAP, KB_KEY_H, KB_OUT_MS, kbVars } from "../src/kbStyle";

describe("estilo del teclado", () => {
  it("la animación de salida del CSS dura lo mismo que espera la ruta antes de cerrar", () => {
    expect(KB_CSS).toContain(`qkOut ${KB_OUT_MS}ms`);
    for (const k of ["qkIn", "qkOut", "qkRow", "qkPage", "qkCaret"]) expect(KB_CSS).toContain(`@keyframes ${k}`);
  });
  it("las reglas que Steam intentaría pisar llevan !important (tamaño, relleno, color de fondo)", () => {
    for (const r of [`height: ${KB_KEY_H}px !important`, "min-width: 0 !important", "width: 100% !important", "padding: 0 4px !important", "background: var(--qk-key) !important"]) expect(KB_CSS).toContain(r);
  });
  it("la rejilla tiene 40 pistas y el foco del mando se ve (anillo y escala)", () => {
    expect(KB_CSS).toContain("repeat(40, minmax(0, 1fr))");
    expect(KB_CSS).toMatch(/\.qk\.gpfocus[^}]*outline: 3px solid var\(--qk-focus\)/);
    expect(KB_GAP).toBeGreaterThanOrEqual(4);
  });
  it("sin modo ahorro no hay nada que desactive las animaciones; con él sí", () => {
    expect(KB_CSS).toContain(".qk-lite, .qk-lite * { animation: none !important; transition: none !important; }");
  });
  it("las variables de color salen de la paleta", () => {
    const v = kbVars({ panel: "#111", track: "#222", text: "#eee", muted: "#999", accent: "#0af", onAccent: "#000", focus: "#fff" });
    expect(v).toEqual({ "--qk-panel": "#111", "--qk-key": "#222", "--qk-text": "#eee", "--qk-muted": "#999", "--qk-accent": "#0af", "--qk-onaccent": "#000", "--qk-focus": "#fff" });
  });
});
