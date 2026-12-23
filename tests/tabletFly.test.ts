import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@decky/api", () => ({ callable: () => vi.fn(async () => ({})) }));
vi.mock("@decky/ui", () => ({ findModuleExport: () => undefined }));
import { setFxStyle } from "../src/fx";
import { finishFades } from "../src/kbShield";
import { isDarkColor } from "../src/look";
import { CURVE, HIDE_MS, OPEN_MS, fly, sheetAt } from "../src/tabletFly";

function sheet() {
  const el = document.body.appendChild(document.createElement("div"));
  let done!: () => void;
  const animate = vi.fn((_k: Keyframe[], _o: KeyframeAnimationOptions) => ({ finished: new Promise<void>((r) => { done = r; }), cancel: vi.fn() }));
  (el as unknown as { animate: unknown }).animate = animate;
  (el as unknown as { getAnimations: unknown }).getAnimations = () => [];
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 902, height: 508 }) as DOMRect;
  return { el, animate, end: () => done() };
}
const tile = () => { const t = document.createElement("div"); t.getBoundingClientRect = () => ({ left: 451, top: 254, width: 90.2, height: 101.6 }) as DOMRect; return t; };

describe("abrir y minimizar en la mesa", () => {
  afterEach(() => { setFxStyle("rebote"); document.body.innerHTML = ""; });
  it("la hoja cae justo encima de la ficha", () => {
    expect(sheetAt({ x: 451, y: 254, w: 90.2, h: 101.6 }, 902, 508)).toBe("translate3d(451.0px,254.0px,0) scale(0.1000,0.2000)");
  });
  it("cortas, con la curva de la guía y solo con transform y opacity", async () => {
    for (const [dir, ms, final] of [["abrir", OPEN_MS, "visible"], ["guardar", HIDE_MS, "hidden"]] as const) {
      const s = sheet(), p = fly(s.el, tile(), dir), [keys, opts] = s.animate.mock.calls[0];
      expect(ms).toBeGreaterThanOrEqual(150); expect(ms).toBeLessThanOrEqual(200);
      expect(opts).toMatchObject({ duration: ms, easing: CURVE });
      for (const k of keys) expect(Object.keys(k).filter((x) => !["transform", "opacity", "offset"].includes(x))).toEqual([]);
      expect(s.el.style.visibility).toBe("visible");
      s.end(); await p;
      expect(s.el.style.visibility).toBe(final);
    }
  });
  it("con las animaciones apagadas o sin ficha de origen va directa al final", async () => {
    const s = sheet();
    await fly(s.el, null, "abrir"); expect(s.el.style.visibility).toBe("visible");
    setFxStyle("no"); await fly(s.el, tile(), "guardar");
    expect(s.el.style.visibility).toBe("hidden"); expect(s.animate).not.toHaveBeenCalled();
  });
  it("los fundidos de Steam se llevan a su final; los que no tienen final se dejan", () => {
    const a = document.createElement("div"), b = a.appendChild(document.createElement("div"));
    const finish = vi.fn();
    (a as unknown as { getAnimations: unknown }).getAnimations = () => [{ finish }, { finish: () => { throw new Error("infinita"); } }];
    expect(finishFades(b)).toBe(1); expect(finish).toHaveBeenCalledTimes(1);
  });
  it("claro u oscuro según el fondo del panel", () => {
    expect(["#1d1f24", "#1f3d33", "rgb(14, 20, 27)", "#000"].map(isDarkColor)).toEqual([true, true, true, true]);
    expect(["#f6f1e4", "rgba(255,255,255,.9)", "#fff", "", "var(--x)"].map(isDarkColor)).toEqual([false, false, false, false, false]);
  });
});
