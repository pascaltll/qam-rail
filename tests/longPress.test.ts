import { createElement as h } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => ({})) }));
vi.mock("@decky/ui", () => ({}));
import { LONG_MS, useLongPress } from "../src/longPress";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let p: ReturnType<typeof useLongPress>;
const tap = vi.fn(), menu = vi.fn();
const down = (x = 0, y = 0) => (p.menu.onPointerDown as (e: object) => void)({ clientX: x, clientY: y });
const move = (x: number, y: number) => (p.menu.onPointerMove as (e: object) => void)({ clientX: x, clientY: y });

describe("tocar o mantener pulsado", () => {
  beforeEach(() => {
    vi.useFakeTimers(); tap.mockClear(); menu.mockClear();
    const C = () => { p = useLongPress(tap, menu); return null; };
    act(() => createRoot(document.createElement("div")).render(h(C)));
  });
  afterEach(() => vi.useRealTimers());
  it("tocar abre; mantener saca el menú y al soltar no abre", () => {
    p.tap(); expect(tap).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    down(); vi.advanceTimersByTime(LONG_MS); expect(menu).toHaveBeenCalledTimes(1);
    p.tap(); expect(tap).toHaveBeenCalledTimes(1);
  });
  it("si el dedo se mueve para desplazar la lista, no sale el menú; el temblor sí se admite", () => {
    down(100, 100); move(100, 130); vi.advanceTimersByTime(LONG_MS * 2); expect(menu).not.toHaveBeenCalled();
    down(100, 100); move(104, 106); vi.advanceTimersByTime(LONG_MS); expect(menu).toHaveBeenCalledTimes(1);
  });
});
