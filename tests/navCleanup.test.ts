import { describe, expect, it, vi } from "vitest";
import { deadPanelTrees, dropDeadPanelTrees } from "../src/navCleanup";

const tree = (connected: boolean, ours: boolean, drop = vi.fn()) => ({
  m_Root: { m_element: { isConnected: connected, matches: () => false, querySelector: () => (ours ? {} : null) } as unknown as Element },
  m_context: { UnregisterGamepadNavigationTree: drop },
});

describe("árboles de navegación abandonados", () => {
  it("solo los nuestros y ya cerrados", () => {
    const dead = tree(false, true);
    expect(deadPanelTrees([dead, tree(true, true), tree(false, false), {}])).toEqual([dead]);
  });
  it("los da de baja y no falla sin Steam", () => {
    const drop = vi.fn();
    (globalThis as Record<string, unknown>).DFL = { getGamepadNavigationTrees: () => [tree(false, true, drop)] };
    expect(dropDeadPanelTrees()).toBe(1);
    expect(drop).toHaveBeenCalledTimes(1);
    delete (globalThis as Record<string, unknown>).DFL;
    expect(dropDeadPanelTrees()).toBe(0);
  });
});
