// dev.157: los efectos del chat se reconocen y se pinta el dibujo que da Steam.
import { createElement as h, act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { EffectLayer, asSent, effectOf, playSent, replayEffect, runningEffects } from "../src/chatEffects";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("efectos del chat", () => {
  it("reconoce el mensaje de efecto y no los demás", () => {
    expect(effectOf('[roomeffect type="firework" limit="0"][/roomeffect]')).toBe("firework");
    // justo tras enviar, Steam guarda el texto de la orden y solo después lo convierte (visto en la Ally)
    expect(effectOf("/roomeffect confetti")).toBe("confetti");
    for (const r of ['[sticker type="x"][/sticker]', "hola [roomeffect]", "usa /roomeffect confetti", ""]) expect(effectOf(r), r).toBeNull();
    expect(asSent("/sticker Lunar2020PigInABlanket")).toBe('[sticker type="Lunar2020PigInABlanket" limit="0"][/sticker]');
    expect(asSent("/roomeffect snow")).toBe('[roomeffect type="snow" limit="0"][/roomeffect]');
    expect(asSent("hola /sticker x")).toBe("hola /sticker x");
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
  it("al enviar un efecto se anima también en tu chat, sin duplicarlo si Steam ya lo puso", () => {
    const add = vi.fn();
    const e = { AddRoomEffect: add, m_rgRunningEffects: [] as Array<{ name: string; render: () => string }> };
    expect(playSent(e, "/roomeffect snow")).toBe(true);
    expect(add).toHaveBeenCalledWith("snow");
    e.m_rgRunningEffects = [{ name: "snow", render: () => "x" }];
    expect(playSent(e, "/roomeffect snow")).toBe(false);
    expect(playSent(e, "hola")).toBe(false);
    expect(add).toHaveBeenCalledTimes(1);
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
