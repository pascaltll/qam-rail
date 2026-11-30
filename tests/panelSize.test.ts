import { describe, expect, it } from "vitest";
import { PANEL_H, panelHeight } from "../src/panelSize";

describe("alto del panel", () => {
  it("en la consola no cambia", () => {
    expect(panelHeight(false, 844)).toBe(PANEL_H);
    expect(panelHeight(true, undefined)).toBe(PANEL_H);
  });
  it("en la TV llena el alto, sin quedar nunca más bajo que antes", () => {
    expect(panelHeight(true, 844)).toBe(748);
    expect(panelHeight(true, 400)).toBe(PANEL_H);
  });
});
