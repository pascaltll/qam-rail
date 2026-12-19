import { describe, expect, it, vi } from "vitest";

vi.mock("@decky/ui", () => ({ findModuleExport: () => undefined, getGamepadNavigationTrees: () => [] }));
vi.mock("../src/ui", () => ({ COLORS: { muted: "#888" } }));

import { PANEL_H, panelView } from "../src/panelSize";
import { statusText } from "../src/StatusLine";

describe("panel alto con juego", () => {
  it("crece según el juego y las franjas, solo en Barras y fuera de la TV", () => {
    expect(panelView(true, false, true, PANEL_H)).toEqual({ lift: 35, height: 452 });
    expect(panelView(true, true, true, PANEL_H)).toEqual({ lift: 35, height: 492 });
    expect(panelView(true, true, false, PANEL_H)).toEqual({ lift: 0, height: 457 });
    expect(panelView(true, false, false, PANEL_H).height).toBe(PANEL_H);
    expect(panelView(false, true, true, PANEL_H).height).toBe(PANEL_H);
    expect(panelView(true, true, true, 600).height).toBe(600);
  });
  it("resume red, batería y hora", () => {
    const t = statusText({ SystemNetworkStore: { m_bIsConnectedToANetwork: true }, SystemPowerStore: { batteryState: { flLevel: 0.76, eACState: 1 } } }, new Date(2026, 0, 1, 5, 20));
    expect(t).toContain("Wi‑Fi");
    expect(t).toContain("76 %");
    expect(t).not.toContain("⚡");
    expect(t).toMatch(/5:20/);
  });
});
