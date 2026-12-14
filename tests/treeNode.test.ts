import { describe, expect, it } from "vitest";
import { findTreeNode } from "../src/nav";

describe("nodo exacto de navegación", () => {
  it("lo encuentra en lo hondo y no inventa", () => {
    const a = {} as Element, b = {} as Element;
    const tree = { m_rgChildren: [{ m_rgChildren: [{ m_element: a }] }] };
    expect(findTreeNode(tree, a)).toBe(tree.m_rgChildren[0].m_rgChildren[0]);
    expect(findTreeNode(tree, b)).toBeNull();
  });
});
