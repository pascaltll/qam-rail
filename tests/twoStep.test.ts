import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { afterPaint, twoStep } from "../src/twoStep";

describe("dibujado en dos pasos", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const win = () => {
    const q: Array<() => void> = [];
    return { q, requestAnimationFrame: (f: () => void) => q.push(f), cancelAnimationFrame: vi.fn() };
  };

  it("encendido salvo que se apague", () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => null } });
    expect(twoStep()).toBe(true);
    vi.stubGlobal("window", { localStorage: { getItem: () => "off" } });
    expect(twoStep()).toBe(false);
  });

  it("espera al segundo fotograma y solo llama una vez", () => {
    const w = win(), f = vi.fn();
    afterPaint(w, f);
    w.q.shift()!();
    expect(f).not.toHaveBeenCalled();
    w.q.shift()!();
    vi.advanceTimersByTime(500);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("sin fotogramas, sale por tiempo; cancelado, no sale", () => {
    const f = vi.fn(), g = vi.fn();
    afterPaint(win(), f);
    afterPaint(win(), g)();
    vi.advanceTimersByTime(300);
    expect(f).toHaveBeenCalledTimes(1);
    expect(g).not.toHaveBeenCalled();
  });
});
