import { describe, expect, it, vi } from "vitest";

vi.mock("@decky/ui", () => ({ findModuleExport: () => undefined, getGamepadNavigationTrees: () => [] }));
vi.mock("../src/ui", () => ({ COLORS: { muted: "#888" } }));

import { PANEL_H, tallPanel } from "../src/panelSize";
import { statusText } from "../src/StatusLine";

describe("panel alto con juego", () => {
  it("solo en el estilo Barras, con juego y fuera de la TV", () => {
    expect(tallPanel(true, true, PANEL_H)).toBe(true);
    expect(tallPanel(true, false, PANEL_H)).toBe(false);
    expect(tallPanel(false, true, PANEL_H)).toBe(false);
    expect(tallPanel(true, true, 600)).toBe(false);
  });
  it("resume red, batería y hora", () => {
    const t = statusText({ SystemNetworkStore: { m_bIsConnectedToANetwork: true }, SystemPowerStore: { batteryState: { flLevel: 0.76, eACState: 1 } } }, new Date(2026, 0, 1, 5, 20));
    expect(t).toContain("Wi‑Fi");
    expect(t).toContain("76 %");
    expect(t).not.toContain("⚡");
    expect(t).toMatch(/5:20/);
  });
});
