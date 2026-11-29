// dev.157: los efectos del chat se reconocen y se pinta el dibujo que da Steam.
import { createElement as h, act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { EffectLayer, effectOf, replayEffect, runningEffects } from "../src/chatEffects";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("efectos del chat", () => {
  it("reconoce el mensaje de efecto y no los demás", () => {
    expect(effectOf('[roomeffect type="firework" limit="0"][/roomeffect]')).toBe("firework");
    for (const r of ['[sticker type="x"][/sticker]', "hola [roomeffect]", "/roomeffect confetti", ""]) expect(effectOf(r), r).toBeNull();
  });
  it("usa el render de Steam, ignora los acabados y nunca lanza", () => {
    const e = { UpdateRunningRoomEffects: vi.fn(), m_rgRunningEffects: [{ name: "confetti", timestamp: 1, render: () => "x" }, { name: "snow", timestamp: 2, render: () => null }] };
    expect(runningEffects(e).map((x) => x.key)).toEqual(["confetti-1"]);
    expect(e.UpdateRunningRoomEffects).toHaveBeenCalled();
    for (const bad of [undefined, null, {}, { m_rgRunningEffects: [{ render: () => { throw new Error("x"); } }] }]) expect(runningEffects(bad)).toEqual([]);
    const add = vi.fn();
    expect(replayEffect({ AddRoomEffect: add }, "snow")).toBe(true);
    expect(add).toHaveBeenCalledWith("snow");
    expect(replayEffect(undefined, "snow")).toBe(false);
  });
  it("un dibujo que revienta no se lleva el chat por delante", async () => {
    const Boom = () => { throw new Error("css de Steam"); };
    const box = document.createElement("div");
    const root = createRoot(box);
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const e = { m_rgRunningEffects: [{ name: "a", timestamp: 1, render: () => h(Boom) }, { name: "b", timestamp: 2, render: () => h("i", { id: "ok" }) }] };
    await act(async () => { root.render(h(EffectLayer, { get: () => e })); });
    expect(box.querySelector("#ok")).not.toBeNull();
    act(() => root.unmount());
    spy.mockRestore();
  });
});
